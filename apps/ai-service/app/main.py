"""FastAPI entry point for CrunchyGreen AI Service."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path
import secrets

from fastapi import Depends, FastAPI, File, Form, HTTPException, Response, Security, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.responses import HTMLResponse, PlainTextResponse
from fastapi.security import APIKeyHeader
from pydantic import TypeAdapter, ValidationError

from app.config import Settings, get_settings
from app.schemas import (
    BatchCategorizeRequest,
    BatchCategorizeResponse,
    CatalogProductItem,
    CategorizeRequest,
    CategorizeResponse,
    ErrorResponse,
    FinancialSummaryRequest,
    FinancialSummaryResponse,
    HealthResponse,
    ImportCsvResponse,
    RootResponse,
)
from app.services.categorizer import LocalCategorizer
from app.services.csv_importer import import_csv_transactions
from app.services.llm_client import get_last_used_provider
from app.services.summarizer import generate_financial_summary

_api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)


def get_categorizer(settings: Settings = Depends(get_settings)) -> LocalCategorizer:
    """Return initialized categorizer instance, loading from disk if not yet loaded."""
    categorizer: LocalCategorizer | None = getattr(app.state, "categorizer", None)
    if categorizer is None or categorizer.model_path != settings.resolved_model_path:
        categorizer = LocalCategorizer(settings.resolved_model_path)
        categorizer.load()
        app.state.categorizer = categorizer
    elif not categorizer.is_loaded and settings.resolved_model_path.exists():
        categorizer.load()
    return categorizer


def verify_api_key(
    api_key: str | None = Security(_api_key_header),
    settings: Settings = Depends(get_settings),
) -> str:
    """Validate service-to-service API key for /api/v1/ai/* endpoints."""
    if not api_key or not secrets.compare_digest(api_key, settings.ai_service_api_key):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing X-API-Key header.",
        )
    return api_key


@asynccontextmanager
async def lifespan(application: FastAPI) -> AsyncIterator[None]:
    """Load local ML categorizer model during application startup."""
    current = get_settings()
    categorizer = LocalCategorizer(current.resolved_model_path)
    categorizer.load()
    application.state.categorizer = categorizer
    yield


settings = get_settings()

_OPENAPI_TAGS = [
    {
        "name": "Health",
        "description": "Endpoint publik untuk memeriksa status layanan, kesiapan model ML lokal, dan konfigurasi LLM.",
    },
    {
        "name": "AI Services",
        "description": "Endpoint AI utama untuk kategorisasi transaksi, impor CSV/XLSX cerdas, dan ringkasan keuangan eksekutif. **Wajib menyertakan header `X-API-Key`.**",
    },
]

_APP_DESCRIPTION = """
Microservice AI untuk **CrunchyGreen POS Multi-Branch (Asah 2026 Capstone)**.

### Autentikasi
Semua endpoint di bawah grup **AI Services** (`/api/v1/ai/*`) wajib menyertakan header:
- `X-API-Key: <AI_SERVICE_API_KEY>`

Gunakan tombol **Authorize** di kanan atas Swagger UI untuk mengisi `X-API-Key` sebelum mencoba endpoint.

### Format Error Standar
Setiap error mengembalikan JSON dengan format:
```json
{
  "detail": "Pesan penjelasan error"
}
```
*(Catatan: error validasi skema `422` bawaan FastAPI mengembalikan array detail validasi per field).*

### Custom Response Header
Endpoint yang memanggil LLM (`/api/v1/ai/import-csv` dan `/api/v1/ai/financial-summary`) menyertakan header:
- `X-LLM-Provider-Used`: Nama provider LLM yang benar-benar digunakan pada permintaan tersebut.
""".strip()


def _error_response(description: str, example_detail: str) -> dict:
    """Bangun spesifikasi respons error OpenAPI yang konsisten."""
    return {
        "model": ErrorResponse,
        "description": description,
        "content": {
            "application/json": {
                "example": {"detail": example_detail},
            }
        },
    }


_COMMON_AUTH_ERROR = {
    status.HTTP_401_UNAUTHORIZED: _error_response(
        "Autentikasi gagal karena header `X-API-Key` tidak ada atau tidak valid.",
        "Invalid or missing X-API-Key header.",
    )
}

_MODEL_UNAVAILABLE_ERROR = {
    status.HTTP_503_SERVICE_UNAVAILABLE: _error_response(
        "Model ML kategorisasi lokal belum termuat atau tidak tersedia.",
        "Categorizer model is not loaded.",
    )
}

_LLM_HEADER_SPEC = {
    "X-LLM-Provider-Used": {
        "description": "Nama provider LLM yang digunakan saat memproses permintaan ini (mis. `gemini`, `openrouter`, `openai`, atau `fallback`).",
        "schema": {"type": "string"},
    }
}

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=_APP_DESCRIPTION,
    openapi_tags=_OPENAPI_TAGS,
    docs_url=None,
    lifespan=lifespan,
)

_API_DOCS_PATH = Path(__file__).resolve().parent.parent / "API_DOCS.md"


@app.get("/docs/markdown", include_in_schema=False)
def get_markdown_docs() -> PlainTextResponse:
    """Return full API documentation as plain-text Markdown for easy copying."""
    if not _API_DOCS_PATH.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File API_DOCS.md tidak ditemukan.",
        )
    return PlainTextResponse(
        content=_API_DOCS_PATH.read_text(encoding="utf-8"),
        media_type="text/markdown; charset=utf-8",
    )


@app.get("/docs", include_in_schema=False)
def custom_swagger_ui_html() -> HTMLResponse:
    """Render Swagger UI with a one-click 'Copy All Docs (Markdown)' toolbar."""
    swagger_response = get_swagger_ui_html(
        openapi_url=app.openapi_url or "/openapi.json",
        title=f"{settings.app_name} - Swagger UI",
    )
    toolbar_html = """
    <div id="cg-docs-toolbar" style="
      position: sticky; top: 0; z-index: 9999;
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: 10px 20px; background: #14532d; color: #ffffff;
      font-family: system-ui, -apple-system, sans-serif; font-size: 14px;
      box-shadow: 0 2px 6px rgba(0,0,0,0.18);
    ">
      <div style="font-weight: 600;">
        CrunchyGreen AI Service &mdash; API Docs
      </div>
      <div style="display: flex; align-items: center; gap: 10px;">
        <button id="cg-copy-docs-btn" type="button" style="
          cursor: pointer; border: none; border-radius: 6px;
          padding: 7px 14px; font-weight: 600; font-size: 13px;
          background: #22c55e; color: #052e16;
        ">
          Copy All Docs (Markdown)
        </button>
        <a href="/docs/markdown" target="_blank" style="
          color: #dcfce7; text-decoration: underline; font-size: 13px;
        ">Raw Markdown</a>
        <a href="/openapi.json" target="_blank" style="
          color: #dcfce7; text-decoration: underline; font-size: 13px;
        ">OpenAPI JSON</a>
      </div>
    </div>
    <script>
      document.getElementById("cg-copy-docs-btn").addEventListener("click", async function () {
        const btn = this;
        const originalText = btn.textContent;
        try {
          const res = await fetch("/docs/markdown");
          if (!res.ok) throw new Error("HTTP " + res.status);
          const md = await res.text();
          await navigator.clipboard.writeText(md);
          btn.textContent = "Tersalin!";
          btn.style.background = "#bbf7d0";
          setTimeout(() => {
            btn.textContent = originalText;
            btn.style.background = "#22c55e";
          }, 2000);
        } catch (err) {
          window.open("/docs/markdown", "_blank");
        }
      });
    </script>
    """
    html = swagger_response.body.decode("utf-8").replace("<body>", f"<body>\n{toolbar_html}", 1)
    return HTMLResponse(content=html)

cors_origins = settings.cors_origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=cors_origins != ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get(
    "/",
    response_model=RootResponse,
    tags=["Health"],
    summary="Informasi Dasar Layanan",
    description="Mengembalikan metadata dasar layanan AI serta tautan menuju endpoint `/health` dan dokumentasi Swagger `/docs`.",
    response_description="Metadata layanan berhasil diambil.",
)
def root() -> dict[str, str]:
    """Return basic service metadata and documentation links."""
    return {
        "service": settings.app_name,
        "version": settings.app_version,
        "health": "/health",
        "docs": "/docs",
    }


@app.get(
    "/health",
    response_model=HealthResponse,
    tags=["Health"],
    summary="Cek Kesehatan Layanan (Health Check)",
    description=(
        "Memeriksa status kesehatan server AI, apakah model ML kategorisasi lokal sudah termuat di memori, "
        "serta status konfigurasi provider LLM aktif. Endpoint ini bersifat publik dan tidak membutuhkan `X-API-Key`."
    ),
    response_description="Status kesehatan layanan dan kesiapan model/LLM.",
)
def health_check(
    app_settings: Settings = Depends(get_settings),
    categorizer: LocalCategorizer = Depends(get_categorizer),
) -> HealthResponse:
    """Return public service health status, model readiness, and LLM configuration."""
    return HealthResponse(
        status="ok",
        model_loaded=categorizer.is_loaded,
        llm_provider=app_settings.llm_provider,
        llm_configured=app_settings.is_llm_configured,
    )


@app.post(
    "/api/v1/ai/categorize",
    response_model=CategorizeResponse,
    tags=["AI Services"],
    dependencies=[Depends(verify_api_key)],
    summary="Kategorisasi Satu Catatan Transaksi",
    description=(
        "Memprediksi **kategori** dan **tipe transaksi (`INCOME` / `EXPENSE`)** untuk satu catatan transaksi mentah dari kasir "
        "menggunakan model ML lokal.\n\n"
        "**Wajib:** Header `X-API-Key` dan field `text` yang tidak boleh kosong atau hanya berisi spasi."
    ),
    response_description="Hasil prediksi kategori, tipe transaksi, teks bersih, dan skor confidence.",
    responses={
        **_COMMON_AUTH_ERROR,
        status.HTTP_422_UNPROCESSABLE_CONTENT: _error_response(
            "Validasi gagal: field `text` kosong, hanya spasi, atau tidak sesuai skema.",
            "Transaction text must not be blank.",
        ),
        **_MODEL_UNAVAILABLE_ERROR,
    },
)
def categorize_transaction(
    payload: CategorizeRequest,
    categorizer: LocalCategorizer = Depends(get_categorizer),
) -> CategorizeResponse:
    """Predict transaction category and INCOME/EXPENSE type for a single raw cashier note."""
    if not payload.text.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Transaction text must not be blank.",
        )
    if not categorizer.is_loaded:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Categorizer model is not loaded.",
        )
    result = categorizer.predict([payload.text])[0]
    return CategorizeResponse(**result)


@app.post(
    "/api/v1/ai/categorize/batch",
    response_model=BatchCategorizeResponse,
    tags=["AI Services"],
    dependencies=[Depends(verify_api_key)],
    summary="Kategorisasi Banyak Catatan Transaksi (Batch)",
    description=(
        "Memprediksi kategori dan tipe transaksi (`INCOME` / `EXPENSE`) untuk daftar catatan transaksi sekaligus "
        "(minimal **1** item, maksimal **200** item per permintaan).\n\n"
        "**Wajib:** Header `X-API-Key` dan seluruh elemen di dalam array `texts` tidak boleh kosong atau hanya berisi spasi."
    ),
    response_description="Daftar hasil prediksi yang urutannya sesuai dengan array input `texts`.",
    responses={
        **_COMMON_AUTH_ERROR,
        status.HTTP_422_UNPROCESSABLE_CONTENT: _error_response(
            "Validasi gagal: array `texts` kosong, melebihi 200 item, atau terdapat elemen kosong/hanya spasi.",
            "All transaction texts must be non-blank.",
        ),
        **_MODEL_UNAVAILABLE_ERROR,
    },
)
def categorize_transactions_batch(
    payload: BatchCategorizeRequest,
    categorizer: LocalCategorizer = Depends(get_categorizer),
) -> BatchCategorizeResponse:
    """Predict transaction categories and types for multiple raw cashier notes."""
    if any(not item.strip() for item in payload.texts):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="All transaction texts must be non-blank.",
        )
    if not categorizer.is_loaded:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Categorizer model is not loaded.",
        )
    results = [CategorizeResponse(**item) for item in categorizer.predict(payload.texts)]
    return BatchCategorizeResponse(results=results)


_catalog_adapter = TypeAdapter(list[CatalogProductItem])


@app.post(
    "/api/v1/ai/import-csv",
    response_model=ImportCsvResponse,
    tags=["AI Services"],
    dependencies=[Depends(verify_api_key)],
    summary="Impor & Normalisasi Transaksi dari CSV / XLSX",
    description=(
        "Mengunggah file laporan transaksi merchant/POS berformat `.csv` atau `.xlsx`, memetakan nama kolom secara otomatis "
        "menggunakan LLM, menormalisasi format tanggal/nominal/channel/metode pembayaran, lalu mengkategorikan seluruh baris "
        "secara batch menggunakan model ML lokal.\n\n"
        "Jika field form `catalog` disertakan, layanan juga akan melakukan **smart product matching** untuk mengisi "
        "`matchedProductId` dan `matchedProductName`.\n\n"
        "**Response Header:** Mengembalikan `X-LLM-Provider-Used` yang menunjukkan provider LLM yang dipakai."
    ),
    response_description="Total baris dan daftar transaksi yang telah dinormalisasi serta dikategorikan.",
    responses={
        status.HTTP_200_OK: {
            "description": "File berhasil diproses dan seluruh baris transaksi telah dinormalisasi.",
            "headers": _LLM_HEADER_SPEC,
        },
        status.HTTP_400_BAD_REQUEST: _error_response(
            "Permintaan tidak valid: format file bukan `.csv`/`.xlsx`, file kosong, encoding tidak didukung, "
            "kolom wajib (deskripsi/nominal/channel) tidak ditemukan, atau format JSON `catalog` salah.",
            "Format JSON 'catalog' tidak valid. Gunakan array [{id, name}].",
        ),
        **_COMMON_AUTH_ERROR,
        status.HTTP_502_BAD_GATEWAY: _error_response(
            "Gagal memetakan header kolom file CSV/XLSX melalui provider LLM.",
            "Gagal memetakan kolom CSV via LLM: connection timeout",
        ),
        **_MODEL_UNAVAILABLE_ERROR,
    },
)
async def import_csv(
    response: Response,
    file: UploadFile = File(
        ...,
        description="File transaksi merchant/POS yang akan diimpor (wajib berformat `.csv` atau `.xlsx`).",
    ),
    channel: str | None = Form(
        default=None,
        description="Opsional. Override sales channel untuk seluruh baris jika kolom channel tidak ada di file (`OFFLINE`, `SHOPEE`, `GRAB`, atau `WHATSAPP`).",
        examples=["SHOPEE"],
    ),
    catalog: str | None = Form(
        default=None,
        description='Opsional. JSON string berisi array katalog produk untuk smart product matching, format: `[{"id": "prod_001", "name": "Crispy Jamur Balado"}]`.',
        examples=['[{"id": "prod_001", "name": "Crispy Jamur Balado"}]'],
    ),
    categorizer: LocalCategorizer = Depends(get_categorizer),
) -> ImportCsvResponse:
    """Import merchant/POS CSV or XLSX, map columns once via LLM, and categorize rows in batch."""
    parsed_catalog: list[CatalogProductItem] | None = None
    if catalog and catalog.strip():
        try:
            parsed_catalog = _catalog_adapter.validate_json(catalog)
        except ValidationError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Format JSON 'catalog' tidak valid. Gunakan array [{id, name}].",
            ) from exc

    raw_bytes = await file.read()
    result = import_csv_transactions(
        raw_bytes=raw_bytes,
        filename=file.filename,
        channel_override=channel,
        categorizer=categorizer,
        catalog=parsed_catalog,
    )
    response.headers["X-LLM-Provider-Used"] = get_last_used_provider()
    return result


@app.post(
    "/api/v1/ai/financial-summary",
    response_model=FinancialSummaryResponse,
    tags=["AI Services"],
    dependencies=[Depends(verify_api_key)],
    summary="Buat Ringkasan Keuangan Eksekutif (LLM)",
    description=(
        "Menghasilkan ringkasan performa keuangan eksekutif (`summary`) dan rekomendasi bisnis yang dapat ditindaklanjuti "
        "(`recommendation`) berdasarkan metrik keuangan periode tertentu menggunakan LLM.\n\n"
        "**Response Header:** Mengembalikan `X-LLM-Provider-Used` yang menunjukkan provider LLM yang dipakai."
    ),
    response_description="Ringkasan performa keuangan dan rekomendasi bisnis dari LLM.",
    responses={
        status.HTTP_200_OK: {
            "description": "Ringkasan keuangan dan rekomendasi berhasil dibuat.",
            "headers": _LLM_HEADER_SPEC,
        },
        **_COMMON_AUTH_ERROR,
        status.HTTP_502_BAD_GATEWAY: _error_response(
            "Gagal menghasilkan ringkasan keuangan dari provider LLM.",
            "Gagal menghasilkan ringkasan keuangan via LLM: upstream error",
        ),
    },
)
def financial_summary(
    payload: FinancialSummaryRequest,
    response: Response,
) -> FinancialSummaryResponse:
    """Generate executive financial summary and actionable recommendation via LLM."""
    result = generate_financial_summary(payload)
    response.headers["X-LLM-Provider-Used"] = get_last_used_provider()
    return result
