"""Importer CSV/XLSX hybrid: pemetaan kolom 1x via LLM + kategorisasi batch ML lokal."""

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
    CategorizeItemResponse,
    CsvColumnMapping,
    ImportCsvResponse,
    ImportedTransaction,
    PaymentMethodType,
    SalesChannelType,
    UnmatchedItemResponse,
)
from app.services.catalog_db import BranchProductItem
from app.services.categorizer import LocalCategorizer, infer_transaction_type
from app.services.llm_client import generate_structured, get_menu_context

_DEFAULT_CHANNELS: set[str] = {"OFFLINE", "SHOPEE", "GRAB", "WHATSAPP"}


def _mock_column_mapping(columns: list[str]) -> CsvColumnMapping:
    """Pemetaan header deterministik saat LLM_PROVIDER=mock."""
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
    """Panggil LLM 1x per file hanya dengan header dan maksimal 3 baris sampel."""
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
    if pd.isna(value):
        return 1
    try:
        parsed = int(round(float(str(value).strip())))
        return max(1, parsed)
    except (ValueError, TypeError):
        return 1


def _parse_date(value: Any) -> str:
    if pd.isna(value) or not str(value).strip():
        return dt_date.today().isoformat()
    parsed = pd.to_datetime(str(value).strip(), errors="coerce")
    if pd.isna(parsed):
        return str(value).strip()[:10]
    return parsed.strftime("%Y-%m-%d")


def _normalize_channel(raw_value: Any, fallback_channel: str | None) -> SalesChannelType:
    candidate = str(raw_value).strip() if not pd.isna(raw_value) else ""
    if not candidate and fallback_channel:
        cleaned_fallback = re.sub(r"[^A-Z0-9_-]+", "_", fallback_channel.strip().upper()).strip("_")
        return cleaned_fallback or "OFFLINE"
    upper = candidate.upper()
    if not upper:
        return "OFFLINE"
    if "SHOPEE" in upper:
        return "SHOPEE"
    if "GRAB" in upper:
        return "GRAB"
    if "WHATSAPP" in upper or upper == "WA":
        return "WHATSAPP"
    if upper in _DEFAULT_CHANNELS:
        return upper
    cleaned = re.sub(r"[^A-Z0-9_-]+", "_", upper).strip("_")
    return cleaned or "OFFLINE"


def _normalize_payment_method(raw_value: Any, channel: str) -> PaymentMethodType:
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
    cleaned = re.sub(r"\([^)]*\)", " ", text.lower())
    cleaned = re.sub(r"\bx\d+\b", " ", cleaned)
    cleaned = re.sub(r"[^a-z0-9\s]", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def _match_catalog_product(
    description: str,
    catalog: list[CatalogProductItem],
) -> tuple[str | None, str | None]:
    """Cari produk katalog paling cocok menggunakan token overlap dan SequenceMatcher."""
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


def _match_csv_income_items(
    description: str,
    row_qty: int,
    by_id: dict[str, BranchProductItem],
    catalog_items: list[CatalogProductItem],
) -> tuple[list[CategorizeItemResponse], list[UnmatchedItemResponse]]:
    """Cocokkan deskripsi baris CSV ke katalog produk cabang tanpa validasi stok."""
    from app.services.transaction_parser import _parse_segment_qty_and_name, _split_item_segments

    segments = _split_item_segments(description)
    if not segments:
        segments = [description.strip()]

    has_inline_qty = bool(
        re.search(r"(?:^|\s)\d+\s*(?:x|pcs|porsi|cup|box)\b|\bx\s*\d+\b", description, flags=re.IGNORECASE)
    )

    matched_by_id: dict[str, CategorizeItemResponse] = {}
    unmatched_items: list[UnmatchedItemResponse] = []

    for segment in segments:
        parsed_qty, item_name = _parse_segment_qty_and_name(segment)
        if not item_name:
            continue
        qty = parsed_qty if (len(segments) > 1 or has_inline_qty) else max(1, row_qty)
        matched_id, _ = _match_catalog_product(item_name, catalog_items)
        matched_bp = by_id.get(matched_id) if matched_id else None

        if matched_bp is not None:
            existing = matched_by_id.get(matched_bp.product_id)
            new_qty = (existing.qty + qty) if existing else qty
            matched_by_id[matched_bp.product_id] = CategorizeItemResponse(
                productId=matched_bp.product_id,
                productName=matched_bp.product_name,
                qty=new_qty,
                unitPrice=matched_bp.unit_price,
                subtotal=new_qty * matched_bp.unit_price,
            )
        else:
            unmatched_items.append(UnmatchedItemResponse(name=item_name, qty=qty))

    return list(matched_by_id.values()), unmatched_items


def import_csv_transactions(
    raw_bytes: bytes,
    filename: str | None,
    branch_products: list[BranchProductItem] | None = None,
    channel_override: str | None = None,
    categorizer: LocalCategorizer | None = None,
) -> ImportCsvResponse:
    """Proses file CSV/XLSX merchant menjadi daftar transaksi terstandarisasi."""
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

    has_amount_col = bool(mapping.amount_col and mapping.amount_col in df.columns)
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

    products = branch_products or []
    by_id = {item.product_id: item for item in products}
    catalog_items = [
        CatalogProductItem(id=item.product_id, name=item.product_name)
        for item in products
    ]

    results: list[ImportedTransaction] = []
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
        row_qty = _parse_qty(raw_qty)

        if tx_type == "INCOME":
            items, unmatched_items = _match_csv_income_items(
                description=description,
                row_qty=row_qty,
                by_id=by_id,
                catalog_items=catalog_items,
            )
            total_amount = sum(item.subtotal for item in items)
        else:
            items = []
            unmatched_items = []
            total_amount = _parse_amount(row[mapping.amount_col]) if has_amount_col else 0

        results.append(
            ImportedTransaction(
                date=_parse_date(raw_date),
                type=tx_type,
                category=category,
                channel=channel,
                paymentMethod=payment_method,
                totalAmount=total_amount,
                items=items,
                unmatchedItems=unmatched_items,
            )
        )

    total_amount_all = sum(item.totalAmount for item in results)
    return ImportCsvResponse(total_rows=len(results), totalAmount=total_amount_all, results=results)
