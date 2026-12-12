"""Parser transaksi hybrid: model ML lokal + katalog DB + batch LLM (fallback regex/fuzzy)."""

from __future__ import annotations

import json
import logging
import re

from app.schemas import (
    BatchCategorizeExtraction,
    CatalogProductItem,
    CategorizeExtraction,
    CategorizeItemResponse,
    CategorizeResponse,
    CategorizeResult,
    ExtractedLineItem,
    PaymentMethodType,
    SalesChannelType,
    StockWarningResponse,
    TransactionType,
    UnmatchedItemResponse,
)
from app.services.catalog_db import BranchProductItem
from app.services.categorizer import LocalCategorizer
from app.services.csv_importer import _match_catalog_product, _normalize_channel
from app.services.llm_client import generate_structured

logger = logging.getLogger(__name__)

_LLM_CHUNK_SIZE = 25

_CHANNEL_NOISE_RE = re.compile(
    r"\b(shopee|shopeefood|grab|grabfood|gojek|gofood|tokopedia|tiktok|lazada|blibli|whatsapp|wa|offline|cash|tunai|qris|gopay|shopeepay|ovo|transfer|tf|bca|mandiri|bri|bni)\b",
    flags=re.IGNORECASE,
)
_AMOUNT_TOKEN_RE = re.compile(
    r"(?:rp\.?\s*)?(\d+(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(rb|ribu|k|jt|juta)?\b",
    flags=re.IGNORECASE,
)


def _detect_channel(text: str) -> SalesChannelType:
    upper = text.upper()
    if "SHOPEE" in upper:
        return "SHOPEE"
    if "GRAB" in upper:
        return "GRAB"
    if "GOFOOD" in upper:
        return "GOFOOD"
    if "GOJEK" in upper:
        return "GOJEK"
    if "TOKOPEDIA" in upper:
        return "TOKOPEDIA"
    if "TIKTOK" in upper:
        return "TIKTOK"
    if re.search(r"\b(WHATSAPP|WA)\b", upper):
        return "WHATSAPP"
    return "OFFLINE"


def _detect_payment_method(text: str, channel: SalesChannelType) -> PaymentMethodType:
    upper = text.upper()
    if re.search(r"\b(QRIS|GOPAY|SHOPEEPAY|OVO|DANA)\b", upper):
        return "QRIS"
    if re.search(r"\b(TRANSFER|TF|BCA|MANDIRI|BRI|BNI|BANK)\b", upper):
        return "TRANSFER"
    if re.search(r"\b(CASH|TUNAI)\b", upper):
        return "CASH"
    return "TRANSFER" if channel in {"SHOPEE", "GRAB"} else "CASH"


def _extract_expense_amount(text: str) -> int:
    best_amount = 0
    for num_str, suffix in _AMOUNT_TOKEN_RE.findall(text):
        suffix_low = (suffix or "").lower()
        # Abaikan angka kecil tanpa satuan/pemisah ribuan (mis. "5 liter", "2x")
        if not suffix_low and "." not in num_str and "," not in num_str and len(num_str) < 4:
            continue

        if suffix_low in {"rb", "ribu", "k"}:
            val = float(num_str.replace(",", ".")) * 1_000
        elif suffix_low in {"jt", "juta"}:
            val = float(num_str.replace(",", ".")) * 1_000_000
        else:
            cleaned = num_str.replace(".", "").replace(",", "")
            val = float(cleaned)

        amount_int = abs(int(round(val)))
        if amount_int > best_amount:
            best_amount = amount_int
    return best_amount


def _split_item_segments(text: str) -> list[str]:
    cleaned = re.sub(r"\([^)]*\)", " ", text)
    cleaned = _CHANNEL_NOISE_RE.sub(" ", cleaned)
    parts = re.split(r"[+,&\n]|\b(?:dan|sama|sm)\b", cleaned, flags=re.IGNORECASE)
    return [part.strip() for part in parts if part and part.strip()]


def _parse_segment_qty_and_name(segment: str) -> tuple[int, str]:
    qty = 1
    working = segment.strip()

    leading = re.match(r"^(\d+)\s*(?:x|pcs|porsi|cup|box|btl|botol)?\s+(.+)$", working, flags=re.IGNORECASE)
    if leading:
        qty = max(1, int(leading.group(1)))
        working = leading.group(2).strip()
    else:
        trailing = re.match(r"^(.+?)\s*(?:x\s*(\d+)|(\d+)\s*(?:x|pcs|porsi|cup|box))$", working, flags=re.IGNORECASE)
        if trailing:
            qty = max(1, int(trailing.group(2) or trailing.group(3)))
            working = trailing.group(1).strip()

    working = re.sub(r"\s+", " ", working).strip(" -.:")
    return qty, working


def _fallback_extract(
    text: str,
    tx_type: TransactionType,
    catalog: list[CatalogProductItem],
    index: int = 0,
) -> CategorizeExtraction:
    """Fallback regex + fuzzy matching saat LLM_PROVIDER=mock atau LLM gagal."""
    channel = _detect_channel(text)
    payment_method = _detect_payment_method(text, channel)

    if tx_type == "EXPENSE":
        return CategorizeExtraction(
            index=index,
            channel=channel,
            paymentMethod=payment_method,
            items=[],
            expenseAmount=_extract_expense_amount(text),
        )

    extracted_items: list[ExtractedLineItem] = []
    for segment in _split_item_segments(text):
        qty, item_name = _parse_segment_qty_and_name(segment)
        if not item_name:
            continue
        matched_id, _ = _match_catalog_product(item_name, catalog)
        extracted_items.append(
            ExtractedLineItem(productId=matched_id, name=item_name, qty=qty)
        )

    return CategorizeExtraction(
        index=index,
        channel=channel,
        paymentMethod=payment_method,
        items=extracted_items,
        expenseAmount=0,
    )


def _extract_chunk_with_llm_or_fallback(
    chunk_entries: list[tuple[int, str, TransactionType]],
    branch_products: list[BranchProductItem],
    catalog_items: list[CatalogProductItem],
) -> list[CategorizeExtraction]:
    catalog_payload = [
        {"id": item.product_id, "name": item.product_name}
        for item in branch_products
    ]
    notes_payload = [
        {"index": idx, "type": tx_type, "text": text}
        for idx, text, tx_type in chunk_entries
    ]

    system_prompt = (
        "Kamu adalah AI parser transaksi untuk POS UMKM F&B CrunchyGreen. "
        "Untuk setiap entri pada daftar catatan kasir, ekstrak objek dengan field:\n"
        "- index: integer sesuai `index` pada input.\n"
        "- channel: nama channel penjualan dalam huruf kapital (mis. OFFLINE, SHOPEE, GRAB, WHATSAPP, GOJEK, GOFOOD, TOKOPEDIA, TIKTOK, dll.; default OFFLINE).\n"
        "- paymentMethod: salah satu dari CASH, QRIS, TRANSFER (default CASH untuk OFFLINE/WHATSAPP, TRANSFER untuk marketplace/ojol jika tidak disebut).\n"
        "- items: jika type=INCOME, pecah setiap item beserta qty (minimal 1) dan cocokkan ke katalog produk cabang di bawah. "
        "Isi productId dengan id dari katalog jika cocok, atau null jika tidak ada di katalog. Jika type=EXPENSE, isi items=[].\n"
        "- expenseAmount: jika type=EXPENSE, ekstrak total nominal Rupiah (bilangan bulat, 0 jika tidak disebut). Jika type=INCOME, isi 0.\n\n"
        f"Katalog Produk Cabang: {json.dumps(catalog_payload, ensure_ascii=False)}"
    )
    user_prompt = (
        "Ekstrak seluruh catatan transaksi berikut menjadi array `results` dengan urutan/index yang sama:\n"
        f"{json.dumps(notes_payload, ensure_ascii=False)}"
    )

    def _mock_chunk() -> BatchCategorizeExtraction:
        return BatchCategorizeExtraction(
            results=[
                _fallback_extract(text, tx_type, catalog_items, index=idx)
                for idx, text, tx_type in chunk_entries
            ]
        )

    try:
        batch_out = generate_structured(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            response_model=BatchCategorizeExtraction,
            mock_factory=_mock_chunk,
        )
    except Exception as exc:
        logger.warning("LLM batch extraction failed in /categorize, using regex/fuzzy fallback: %s", exc)
        return _mock_chunk().results

    by_index = {item.index: item for item in batch_out.results}
    aligned: list[CategorizeExtraction] = []
    for pos, (idx, text, tx_type) in enumerate(chunk_entries):
        matched = by_index.get(idx)
        if matched is None and pos < len(batch_out.results) and len(batch_out.results) == len(chunk_entries):
            matched = batch_out.results[pos]
        if matched is None:
            matched = _fallback_extract(text, tx_type, catalog_items, index=idx)
        aligned.append(matched)
    return aligned


def _build_categorize_result(
    text: str,
    category: str,
    tx_type: TransactionType,
    extraction: CategorizeExtraction,
    by_id: dict[str, BranchProductItem],
    catalog_items: list[CatalogProductItem],
) -> CategorizeResult:
    channel = _normalize_channel(extraction.channel, None)
    if tx_type == "EXPENSE":
        expense_amount = extraction.expenseAmount or _extract_expense_amount(text)
        return CategorizeResult(
            type="EXPENSE",
            category=category,
            channel=channel,
            paymentMethod=extraction.paymentMethod,
            totalAmount=max(0, expense_amount),
            items=[],
            unmatchedItems=[],
            stockWarnings=[],
        )

    requested_qty_by_id: dict[str, int] = {}
    unmatched_items: list[UnmatchedItemResponse] = []

    for raw_item in extraction.items:
        qty = max(1, raw_item.qty)
        matched_bp = by_id.get(raw_item.productId) if raw_item.productId else None
        if matched_bp is None:
            fallback_id, _ = _match_catalog_product(raw_item.name, catalog_items)
            if fallback_id:
                matched_bp = by_id.get(fallback_id)

        if matched_bp is not None:
            requested_qty_by_id[matched_bp.product_id] = (
                requested_qty_by_id.get(matched_bp.product_id, 0) + qty
            )
        else:
            clean_name = raw_item.name.strip()
            if clean_name:
                unmatched_items.append(UnmatchedItemResponse(name=clean_name, qty=qty))

    items: list[CategorizeItemResponse] = []
    stock_warnings: list[StockWarningResponse] = []

    for product_id, requested_qty in requested_qty_by_id.items():
        bp = by_id[product_id]
        if bp.stock <= 0:
            stock_warnings.append(
                StockWarningResponse(
                    productId=bp.product_id,
                    productName=bp.product_name,
                    requestedQty=requested_qty,
                    availableStock=0,
                    message=f"Stok untuk menu {bp.product_name} sudah habis.",
                )
            )
            continue

        if requested_qty > bp.stock:
            stock_warnings.append(
                StockWarningResponse(
                    productId=bp.product_id,
                    productName=bp.product_name,
                    requestedQty=requested_qty,
                    availableStock=bp.stock,
                    message=f"Stok untuk menu {bp.product_name} tidak mencukupi (tersisa {bp.stock}, diminta {requested_qty}).",
                )
            )

        items.append(
            CategorizeItemResponse(
                productId=bp.product_id,
                productName=bp.product_name,
                qty=requested_qty,
                unitPrice=bp.unit_price,
                subtotal=requested_qty * bp.unit_price,
            )
        )

    total_amount = sum(item.subtotal for item in items)

    return CategorizeResult(
        type="INCOME",
        category=category,
        channel=channel,
        paymentMethod=extraction.paymentMethod,
        totalAmount=total_amount,
        items=items,
        unmatchedItems=unmatched_items,
        stockWarnings=stock_warnings,
    )


def categorize_batch_with_catalog(
    texts: list[str],
    categorizer: LocalCategorizer,
    branch_products: list[BranchProductItem],
) -> CategorizeResponse:
    """Kategorisasi 1-N catatan transaksi, cocokkan item ke katalog DB, dan hitung total."""
    predictions = categorizer.predict(texts)
    by_id = {item.product_id: item for item in branch_products}
    catalog_items = [
        CatalogProductItem(id=item.product_id, name=item.product_name)
        for item in branch_products
    ]

    entries: list[tuple[int, str, TransactionType]] = [
        (idx, text, pred["type"])  # type: ignore[misc]
        for idx, (text, pred) in enumerate(zip(texts, predictions))
    ]

    extractions: list[CategorizeExtraction] = []
    for start in range(0, len(entries), _LLM_CHUNK_SIZE):
        chunk = entries[start : start + _LLM_CHUNK_SIZE]
        extractions.extend(
            _extract_chunk_with_llm_or_fallback(chunk, branch_products, catalog_items)
        )

    results = [
        _build_categorize_result(
            text=text,
            category=str(pred["category"]),
            tx_type=pred["type"],  # type: ignore[arg-type]
            extraction=extraction,
            by_id=by_id,
            catalog_items=catalog_items,
        )
        for text, pred, extraction in zip(texts, predictions, extractions)
    ]
    return CategorizeResponse(results=results)
