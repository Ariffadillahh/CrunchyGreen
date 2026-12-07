"""Hybrid CSV Importer: 1x LLM header mapping per file + batch LocalCategorizer."""

from __future__ import annotations

from datetime import date as dt_date
from difflib import SequenceMatcher
import io
import json
import re
from typing import Any, get_args

from fastapi import HTTPException, status
import pandas as pd

from app.config import get_settings
from app.schemas import (
    CatalogProductItem,
    CsvColumnMapping,
    ImportCsvResponse,
    ImportedTransaction,
    PaymentMethodType,
    SalesChannelType,
)
from app.services.categorizer import LocalCategorizer, infer_transaction_type
from app.services.llm_client import generate_structured, get_menu_context

_ALLOWED_CHANNELS: set[str] = set(get_args(SalesChannelType))


def _mock_column_mapping(columns: list[str]) -> CsvColumnMapping:
    """Deterministic header mapper used when LLM_PROVIDER=mock."""
    lower_map = {col.lower().strip(): col for col in columns}

    def pick(candidates: tuple[str, ...]) -> str | None:
        for cand in candidates:
            for low, orig in lower_map.items():
                if cand in low:
                    return orig
        return None

    return CsvColumnMapping(
        date_col=pick(("tanggal", "date", "waktu", "order time", "tgl")),
        description_col=pick(("produk", "product", "item", "deskripsi", "description", "catatan", "note", "keterangan")),
        qty_col=pick(("qty", "jumlah", "quantity", "jml")),
        amount_col=pick(("total", "amount", "nominal", "net sales", "harga", "price", "nilai")),
        channel_col=pick(("channel", "kanal", "sumber", "platform")),
        payment_method_col=pick(("payment", "metode", "bayar")),
    )


def _read_tabular_bytes(raw_bytes: bytes, filename: str | None) -> pd.DataFrame:
    """Validate and parse uploaded .csv or .xlsx bytes into a non-empty DataFrame."""
    lower_name = (filename or "").lower()
    if not lower_name.endswith((".csv", ".xlsx")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File yang diunggah harus berformat .csv atau .xlsx.",
        )

    if not raw_bytes or not raw_bytes.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File kosong.",
        )

    if lower_name.endswith(".xlsx"):
        try:
            df = pd.read_excel(io.BytesIO(raw_bytes))
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Gagal membaca file Excel (.xlsx): {exc}",
            ) from exc
    else:
        for encoding in ("utf-8-sig", "utf-8", "latin-1"):
            try:
                df = pd.read_csv(io.BytesIO(raw_bytes), encoding=encoding)
                break
            except UnicodeDecodeError:
                continue
            except pd.errors.EmptyDataError as exc:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="File CSV tidak memiliki data.",
                ) from exc
            except Exception as exc:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Gagal membaca file CSV: {exc}",
                ) from exc
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Encoding file CSV tidak didukung.",
            )

    if df.empty or len(df.columns) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File hanya berisi header atau tidak memiliki baris transaksi.",
        )
    return df


def _map_columns_with_llm(df: pd.DataFrame) -> CsvColumnMapping:
    """Call LLM once per CSV using only headers and up to 3 sample rows."""
    columns = [str(col) for col in df.columns]
    sample_rows = df.head(3).fillna("").to_dict(orient="records")

    system_prompt = (
        "Kamu adalah AI Data Engineer untuk POS UMKM F&B Crunchy Green. "
        f"{get_menu_context()} "
        "Tugasmu memetakan nama kolom mentah dari file CSV ekspor merchant/kasir "
        "ke skema standar: date_col, description_col, qty_col, amount_col, "
        "channel_col, payment_method_col. Isi null jika kolom tidak ada di CSV."
    )
    user_prompt = (
        "Petakan daftar header CSV dan maksimal 3 baris sampel berikut ke skema standar:\n"
        f"Headers: {json.dumps(columns, ensure_ascii=False)}\n"
        f"Sample rows: {json.dumps(sample_rows, ensure_ascii=False, default=str)}"
    )

    try:
        return generate_structured(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            response_model=CsvColumnMapping,
            mock_factory=lambda: _mock_column_mapping(columns),
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gagal memetakan kolom CSV via LLM: {exc}",
        ) from exc


def _parse_amount(value: Any) -> int:
    """Parse numeric or formatted currency strings ('Rp 85.000', '170,000') into integer IDR."""
    if pd.isna(value):
        return 0
    if isinstance(value, (int, float)):
        return abs(int(round(float(value))))

    raw = str(value).strip()
    if not raw:
        return 0
    cleaned = re.sub(r"(?i)rp|\s", "", raw)
    if re.fullmatch(r"-?\d{1,3}(?:\.\d{3})+", cleaned):
        cleaned = cleaned.replace(".", "")
    elif re.fullmatch(r"-?\d+(?:,\d{3})+", cleaned):
        cleaned = cleaned.replace(",", "")
    else:
        cleaned = cleaned.replace(",", ".")

    digits = re.sub(r"[^0-9.]", "", cleaned)
    if not digits:
        return 0
    return abs(int(round(float(digits))))


def _parse_qty(value: Any) -> int:
    """Parse quantity into positive integer >= 1."""
    if pd.isna(value):
        return 1
    try:
        parsed = int(round(float(str(value).strip())))
        return max(1, parsed)
    except (ValueError, TypeError):
        return 1


def _parse_date(value: Any) -> str:
    """Normalize date value into YYYY-MM-DD string."""
    if pd.isna(value) or not str(value).strip():
        return dt_date.today().isoformat()
    parsed = pd.to_datetime(str(value).strip(), errors="coerce")
    if pd.isna(parsed):
        return str(value).strip()[:10]
    return parsed.strftime("%Y-%m-%d")


def _normalize_channel(raw_value: Any, fallback_channel: str | None) -> SalesChannelType:
    """Normalize channel into OFFLINE | SHOPEE | GRAB | WHATSAPP."""
    candidate = str(raw_value).strip() if not pd.isna(raw_value) else ""
    if not candidate and fallback_channel:
        candidate = fallback_channel.strip()
    upper = candidate.upper()
    if "SHOPEE" in upper:
        return "SHOPEE"
    if "GRAB" in upper or "GOJEK" in upper or "GOFOOD" in upper:
        return "GRAB"
    if "WHATSAPP" in upper or "WA" in upper:
        return "WHATSAPP"
    if upper in _ALLOWED_CHANNELS:
        return upper  # type: ignore[return-value]
    return "OFFLINE"


def _normalize_payment_method(raw_value: Any, channel: str) -> PaymentMethodType:
    """Normalize payment method into Prisma PaymentMethod enum: CASH | QRIS | TRANSFER."""
    if not pd.isna(raw_value):
        upper = str(raw_value).strip().upper()
        if "QRIS" in upper or "GOPAY" in upper or "SHOPEEPAY" in upper or "OVO" in upper:
            return "QRIS"
        if "CASH" in upper or "TUNAI" in upper:
            return "CASH"
        if "TRANSFER" in upper or "TF" in upper or "BCA" in upper or "BANK" in upper:
            return "TRANSFER"
    return "TRANSFER" if channel in {"SHOPEE", "GRAB"} else "CASH"


def _normalize_for_match(text: str) -> str:
    """Strip channel/qty noise for product catalog fuzzy matching."""
    cleaned = re.sub(r"\([^)]*\)", " ", text.lower())
    cleaned = re.sub(r"\bx\d+\b", " ", cleaned)
    cleaned = re.sub(r"[^a-z0-9\s]", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def _match_catalog_product(
    description: str,
    catalog: list[CatalogProductItem],
) -> tuple[str | None, str | None]:
    """Find best matching DB product using token overlap and SequenceMatcher."""
    if not catalog:
        return None, None

    norm_desc = _normalize_for_match(description)
    if not norm_desc:
        return None, None
    desc_tokens = set(norm_desc.split())

    best_score = 0.0
    best_item: CatalogProductItem | None = None
    for item in catalog:
        norm_name = _normalize_for_match(item.name)
        if not norm_name:
            continue
        if norm_name in norm_desc:
            score = 0.95 + (len(norm_name) / max(len(norm_desc), 1)) * 0.05
        else:
            name_tokens = set(norm_name.split())
            overlap = len(desc_tokens & name_tokens) / max(len(name_tokens), 1)
            seq_ratio = SequenceMatcher(None, norm_desc, norm_name).ratio()
            score = (overlap * 0.65) + (seq_ratio * 0.35)

        if score > best_score:
            best_score = score
            best_item = item

    if best_item is not None and best_score >= 0.55:
        return best_item.id, best_item.name
    return None, None


def import_csv_transactions(
    raw_bytes: bytes,
    filename: str | None,
    channel_override: str | None = None,
    categorizer: LocalCategorizer | None = None,
    catalog: list[CatalogProductItem] | None = None,
) -> ImportCsvResponse:
    """Process an uploaded merchant/POS CSV or XLSX into standardized categorized transactions."""
    if categorizer is None:
        categorizer = LocalCategorizer(get_settings().resolved_model_path)
        categorizer.load()

    if not categorizer.is_loaded:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Categorizer model is not loaded.",
        )

    df = _read_tabular_bytes(raw_bytes, filename)
    mapping = _map_columns_with_llm(df)

    if not mapping.description_col or mapping.description_col not in df.columns:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Kolom deskripsi/produk tidak ditemukan di file CSV.",
        )
    if not mapping.amount_col or mapping.amount_col not in df.columns:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Kolom nominal/amount tidak ditemukan di file CSV.",
        )

    has_channel_col = bool(mapping.channel_col and mapping.channel_col in df.columns)
    normalized_override = channel_override.strip().upper() if channel_override and channel_override.strip() else None
    if not has_channel_col and not normalized_override:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Kolom channel tidak ditemukan di CSV. Lampirkan parameter form 'channel' (mis. SHOPEE/GRAB).",
        )

    descriptions = [
        str(val).strip() if not pd.isna(val) and str(val).strip() else "Transaksi Tanpa Keterangan"
        for val in df[mapping.description_col].tolist()
    ]
    predictions = categorizer.predict(descriptions)

    transactions: list[ImportedTransaction] = []
    for idx, (_, row) in enumerate(df.iterrows()):
        description = descriptions[idx]
        category = str(predictions[idx]["category"])
        tx_type = infer_transaction_type(category)

        raw_channel = row[mapping.channel_col] if has_channel_col else None
        channel = _normalize_channel(raw_channel, normalized_override)

        raw_pm = row[mapping.payment_method_col] if (mapping.payment_method_col and mapping.payment_method_col in df.columns) else None
        payment_method = _normalize_payment_method(raw_pm, channel)

        raw_date = row[mapping.date_col] if (mapping.date_col and mapping.date_col in df.columns) else None
        raw_qty = row[mapping.qty_col] if (mapping.qty_col and mapping.qty_col in df.columns) else 1
        matched_id, matched_name = (
            _match_catalog_product(description, catalog or [])
            if tx_type == "INCOME"
            else (None, None)
        )

        transactions.append(
            ImportedTransaction(
                date=_parse_date(raw_date),
                description=description,
                qty=_parse_qty(raw_qty),
                amount=_parse_amount(row[mapping.amount_col]),
                type=tx_type,
                category=category,
                channel=channel,
                paymentMethod=payment_method,
                matchedProductId=matched_id,
                matchedProductName=matched_name,
            )
        )

    return ImportCsvResponse(total_rows=len(transactions), transactions=transactions)
