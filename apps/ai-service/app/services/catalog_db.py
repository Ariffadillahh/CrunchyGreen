"""Repositori PostgreSQL untuk mengambil produk aktif dan harga cabang."""

from __future__ import annotations

from dataclasses import dataclass
import logging
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

from fastapi import HTTPException, status
import psycopg

from app.config import get_settings

logger = logging.getLogger(__name__)

_BRANCH_PRODUCTS_SQL = """
SELECT
    p."id" AS product_id,
    p."name" AS product_name,
    bp."price" AS price,
    bp."stock" AS stock
FROM "BranchProduct" bp
INNER JOIN "Product" p ON p."id" = bp."productId"
WHERE bp."branchId" = %s
  AND bp."isAvailable" = TRUE
  AND p."deletedAt" IS NULL
  AND p."status" = 'ACTIVE'
ORDER BY p."name" ASC
"""


@dataclass(frozen=True)
class BranchProductItem:
    product_id: str
    product_name: str
    unit_price: int
    stock: int = 0


_UNSUPPORTED_URI_PARAMS = {
    "schema",
    "pgbouncer",
    "connection_limit",
    "pool_timeout",
    "statement_cache_capacity",
}


def _sanitize_database_url(database_url: str) -> str:
    """Hapus parameter URI Prisma/PgBouncer yang tidak didukung psycopg."""
    parsed = urlparse(database_url.strip())
    if not parsed.query:
        return database_url.strip()
    filtered_params = [
        (key, value)
        for key, value in parse_qsl(parsed.query, keep_blank_values=True)
        if key.lower() not in _UNSUPPORTED_URI_PARAMS
    ]
    return urlunparse(parsed._replace(query=urlencode(filtered_params)))


def fetch_branch_products(branch_id: str) -> list[BranchProductItem]:
    """Ambil daftar produk aktif cabang langsung dari PostgreSQL."""
    settings = get_settings()
    raw_url = settings.database_url.strip()
    if not raw_url:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="DATABASE_URL is not configured.",
        )

    conn_str = _sanitize_database_url(raw_url)
    try:
        with psycopg.connect(conn_str, connect_timeout=5, prepare_threshold=None) as conn:
            with conn.cursor() as cur:
                cur.execute(_BRANCH_PRODUCTS_SQL, (branch_id,))
                rows = cur.fetchall()
    except Exception as exc:
        logger.error("Failed to query branch products for branchId=%s: %s", branch_id, exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection failed while fetching branch products.",
        ) from exc

    return [
        BranchProductItem(
            product_id=str(product_id),
            product_name=str(product_name),
            unit_price=int(round(float(price))),
            stock=int(stock or 0),
        )
        for product_id, product_name, price, stock in rows
    ]
