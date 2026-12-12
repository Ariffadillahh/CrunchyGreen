"""Entry point FastAPI untuk CrunchyGreen AI Service."""

from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from pathlib import Path
import secrets

from fastapi import Depends, FastAPI, File, Form, HTTPException, Response, Security, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.responses import HTMLResponse, PlainTextResponse
from fastapi.security import APIKeyHeader

from app.config import Settings, get_settings
from app.schemas import (
    CategorizeRequest,
    CategorizeResponse,
    ErrorResponse,
    FinancialSummaryRequest,
    FinancialSummaryResponse,
    HealthResponse,
    ImportCsvResponse,
    RootResponse,
)
from app.services.catalog_db import BranchProductItem, fetch_branch_products
from app.services.categorizer import LocalCategorizer
from app.services.csv_importer import import_csv_transactions
from app.services.llm_client import get_last_used_provider
from app.services.summarizer import generate_financial_summary
from app.services.transaction_parser import categorize_batch_with_catalog

_api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)


def get_categorizer(settings: Settings = Depends(get_settings)) -> LocalCategorizer:
    categorizer: LocalCategorizer | None = getattr(app.state, "categorizer", None)
    if categorizer is None or categorizer.model_path != settings.resolved_model_path:
        categorizer = LocalCategorizer(settings.resolved_model_path)
        categorizer.load()
        app.state.categorizer = categorizer
    elif not categorizer.is_loaded and settings.resolved_model_path.exists():
        categorizer.load()
    return categorizer


def get_branch_catalog_loader() -> Callable[[str], list[BranchProductItem]]:
    return fetch_branch_products


def verify_api_key(
    api_key: str | None = Security(_api_key_header),
    settings: Settings = Depends(get_settings),
) -> str:
    if not api_key or not secrets.compare_digest(api_key, settings.ai_service_api_key):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing X-API-Key header.",
        )
    return api_key


@asynccontextmanager
async def lifespan(application: FastAPI) -> AsyncIterator[None]:
    """Muat model ML lokal ke memori saat startup."""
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
Endpoint yang memanggil LLM (`/api/v1/ai/categorize`, `/api/v1/ai/import-csv`, dan `/api/v1/ai/financial-summary`) menyertakan header:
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
    """Render Swagger UI dengan toolbar salin dokumentasi Markdown."""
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
    summary="Kategorisasi & Ekstraksi Item Catatan Transaksi (1 - 200 Item)",
    description=(
        "Memprediksi **kategori** dan **tipe transaksi (`INCOME` / `EXPENSE`)** untuk satu atau banyak catatan transaksi "
        "(minimal **1**, maksimal **200** item) menggunakan model ML lokal, mengambil katalog produk aktif cabang (`branchId`) "
        "dari PostgreSQL (1x query per request), lalu mengekstrak `channel`, `paymentMethod`, daftar `items` beserta harga & subtotal, "
        "`unmatchedItems`, `stockWarnings` (validasi stok habis/kurang per menu tanpa menggagalkan menu lain), dan `totalAmount` secara batch.\n\n"
        "**Wajib:** Header `X-API-Key`, field `branchId` non-blank, dan array `texts` (1–200 item non-blank)."
    ),
    response_description="Daftar hasil kategorisasi, item produk yang cocok dengan katalog DB, dan kalkulasi total transaksi.",
    responses={
        status.HTTP_200_OK: {
            "description": "Seluruh catatan transaksi berhasil dikategorikan dan dicocokkan dengan katalog cabang.",
            "headers": _LLM_HEADER_SPEC,
        },
        **_COMMON_AUTH_ERROR,
        status.HTTP_422_UNPROCESSABLE_CONTENT: _error_response(
            "Validasi gagal: `branchId` kosong/hanya spasi, atau `texts` kosong, melebihi 200 item, atau berisi elemen kosong/hanya spasi.",
            "branchId and all transaction texts must be non-blank.",
        ),
        **_MODEL_UNAVAILABLE_ERROR,
    },
)
def categorize_transactions(
    payload: CategorizeRequest,
    response: Response,
    categorizer: LocalCategorizer = Depends(get_categorizer),
    branch_catalog_loader: Callable[[str], list[BranchProductItem]] = Depends(get_branch_catalog_loader),
) -> CategorizeResponse:
    if not payload.branchId.strip() or any(not item.strip() for item in payload.texts):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="branchId and all transaction texts must be non-blank.",
        )
    if not categorizer.is_loaded:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Categorizer model is not loaded.",
        )
    branch_products = branch_catalog_loader(payload.branchId.strip())
    result = categorize_batch_with_catalog(payload.texts, categorizer, branch_products)
    response.headers["X-LLM-Provider-Used"] = get_last_used_provider()
    return result


@app.post(
    "/api/v1/ai/import-csv",
    response_model=ImportCsvResponse,
    tags=["AI Services"],
    dependencies=[Depends(verify_api_key)],
    summary="Impor & Normalisasi Transaksi dari CSV / XLSX",
    description=(
        "Mengunggah file laporan transaksi merchant/POS berformat `.csv` atau `.xlsx`, memetakan nama kolom secara otomatis "
        "menggunakan LLM, menormalisasi tanggal/channel/metode pembayaran, mengkategorikan seluruh baris "
        "secara batch menggunakan model ML lokal, serta mencocokkan produk ke katalog aktif cabang (`branchId`) dari PostgreSQL "
        "untuk menghasilkan `items`, `unmatchedItems`, dan `totalAmount` (tanpa validasi stok).\n\n"
        "**Contoh Request (`multipart/form-data`):**\n"
        "- `file`: `laporan_shopee.csv`\n"
        "- `branchId`: `217f3fa7-ff67-41ee-afb6-04cfc29ce428`\n"
        "- `channel` *(opsional)*: `SHOPEE`\n\n"
        "**Contoh Isi File CSV:**\n"
        "```csv\n"
        "Tanggal,Produk,Qty,Total,Metode Pembayaran\n"
        "2026-05-01,Crispy Jamur Balado,2,36000,QRIS\n"
        "2026-05-01,Beli minyak goreng 5L,1,95000,CASH\n"
        "```\n\n"
        "**Response Header:** Mengembalikan `X-LLM-Provider-Used` yang menunjukkan provider LLM yang dipakai."
    ),
    response_description="Total baris dan daftar hasil transaksi (`results`) yang telah dinormalisasi serta dicocokkan dengan katalog cabang.",
    responses={
        status.HTTP_200_OK: {
            "description": "File berhasil diproses dan seluruh baris transaksi telah dinormalisasi.",
            "headers": _LLM_HEADER_SPEC,
        },
        status.HTTP_400_BAD_REQUEST: _error_response(
            "Permintaan tidak valid: format file bukan `.csv`/`.xlsx`, file kosong, encoding tidak didukung, "
            "atau kolom wajib (deskripsi/nominal/channel) tidak ditemukan.",
            "Kolom deskripsi/produk tidak ditemukan di file CSV.",
        ),
        **_COMMON_AUTH_ERROR,
        status.HTTP_422_UNPROCESSABLE_CONTENT: _error_response(
            "Validasi gagal: `branchId` kosong atau hanya berisi spasi.",
            "branchId must not be blank.",
        ),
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
    branchId: str = Form(
        ...,
        description="Wajib. ID cabang (`Branch.id`) untuk mengambil daftar produk aktif dan harga cabang dari database.",
        examples=["branch_001"],
    ),
    channel: str | None = Form(
        default=None,
        description="Opsional. Override sales channel untuk seluruh baris jika kolom channel tidak ada di file (mis. `OFFLINE`, `SHOPEE`, `GRAB`, `WHATSAPP`, `GOJEK`, dll.).",
        examples=["SHOPEE"],
    ),
    categorizer: LocalCategorizer = Depends(get_categorizer),
    branch_catalog_loader: Callable[[str], list[BranchProductItem]] = Depends(get_branch_catalog_loader),
) -> ImportCsvResponse:
    if not branchId.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="branchId must not be blank.",
        )

    branch_products = branch_catalog_loader(branchId.strip())
    raw_bytes = await file.read()
    result = import_csv_transactions(
        raw_bytes=raw_bytes,
        filename=file.filename,
        branch_products=branch_products,
        channel_override=channel,
        categorizer=categorizer,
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
    result = generate_financial_summary(payload)
    response.headers["X-LLM-Provider-Used"] = get_last_used_provider()
    return result
