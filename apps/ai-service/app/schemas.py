"""Pydantic v2 request, response, and LLM structured output schemas for CrunchyGreen AI Service."""

from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

TransactionType = Literal["INCOME", "EXPENSE"]
PaymentMethodType = Literal["CASH", "QRIS", "TRANSFER"]
SalesChannelType = Literal["OFFLINE", "SHOPEE", "GRAB", "WHATSAPP"]


class ErrorResponse(BaseModel):
    """Skema respons error standar untuk HTTPException."""

    detail: str = Field(..., description="Pesan penjelasan error dari server.")

    model_config = ConfigDict(
        json_schema_extra={
            "example": {"detail": "Invalid or missing X-API-Key header."}
        }
    )


class RootResponse(BaseModel):
    """Metadata dasar layanan dan tautan dokumentasi."""

    service: str = Field(..., description="Nama layanan AI.")
    version: str = Field(..., description="Versi aplikasi saat ini.")
    health: str = Field(..., description="Path endpoint health check.")
    docs: str = Field(..., description="Path endpoint Swagger UI.")

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "service": "CrunchyGreen AI Service",
                "version": "1.0.0",
                "health": "/health",
                "docs": "/docs",
            }
        }
    )


class HealthResponse(BaseModel):
    """Payload respons untuk pemeriksaan kesehatan layanan."""

    status: str = Field(default="ok", description="Status kesehatan server (`ok` jika berjalan normal).")
    model_loaded: bool = Field(..., description="Menandakan apakah model ML kategorisasi lokal sudah termuat di memori.")
    llm_provider: str = Field(..., description="Provider LLM aktif yang dikonfigurasi (mis. `gemini`, `openrouter`, `openai`).")
    llm_configured: bool = Field(..., description="Menandakan apakah API key untuk provider LLM sudah dikonfigurasi.")

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "status": "ok",
                "model_loaded": True,
                "llm_provider": "gemini",
                "llm_configured": True,
            }
        }
    )


class CategorizeRequest(BaseModel):
    """Payload permintaan kategorisasi untuk satu catatan transaksi kasir."""

    text: str = Field(
        ...,
        min_length=1,
        description="Catatan transaksi mentah dari kasir atau deskripsi pemasukan/pengeluaran (tidak boleh hanya spasi).",
    )

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"text": "2x Crispy Jamur Balado + Es Teh Manis"},
                {"text": "Beli minyak goreng 5 liter dan tepung bumbu"},
            ]
        }
    )


class CategorizeResponse(BaseModel):
    """Hasil prediksi kategori dan tipe transaksi (INCOME/EXPENSE) untuk satu catatan."""

    raw_text: str = Field(..., description="Teks transaksi asli sesuai input.")
    cleaned_text: str = Field(..., description="Teks hasil preprocessing/pembersihan sebelum diprediksi model.")
    category: str = Field(..., description="Nama kategori hasil prediksi (mis. `Penjualan Produk`, `Bahan Baku`).")
    type: TransactionType = Field(..., description="Tipe transaksi hasil prediksi (`INCOME` atau `EXPENSE`).")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Tingkat keyakinan prediksi model lokal (rentang `0.0` hingga `1.0`).")
    source: str = Field(default="local_model", description="Sumber prediksi yang digunakan (`local_model`).")

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "raw_text": "2x Crispy Jamur Balado + Es Teh Manis",
                "cleaned_text": "crispy jamur balado es teh manis",
                "category": "Penjualan Produk",
                "type": "INCOME",
                "confidence": 0.94,
                "source": "local_model",
            }
        }
    )


class BatchCategorizeRequest(BaseModel):
    """Payload permintaan kategorisasi secara batch (maksimal 200 catatan)."""

    texts: list[str] = Field(
        ...,
        min_length=1,
        max_length=200,
        description="Daftar catatan transaksi mentah (minimal 1 item, maksimal 200 item, tidak boleh ada item kosong).",
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "texts": [
                    "2x Crispy Jamur Balado + Es Teh Manis",
                    "Beli minyak goreng 5 liter dan tepung bumbu",
                    "Bayar tagihan listrik ruko bulan Mei",
                ]
            }
        }
    )


class BatchCategorizeResponse(BaseModel):
    """Hasil prediksi kategorisasi untuk seluruh daftar catatan transaksi."""

    results: list[CategorizeResponse] = Field(..., description="Daftar hasil prediksi berurutan sesuai indeks input `texts`.")

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "results": [
                    {
                        "raw_text": "2x Crispy Jamur Balado + Es Teh Manis",
                        "cleaned_text": "crispy jamur balado es teh manis",
                        "category": "Penjualan Produk",
                        "type": "INCOME",
                        "confidence": 0.94,
                        "source": "local_model",
                    },
                    {
                        "raw_text": "Beli minyak goreng 5 liter dan tepung bumbu",
                        "cleaned_text": "beli minyak goreng liter tepung bumbu",
                        "category": "Bahan Baku",
                        "type": "EXPENSE",
                        "confidence": 0.91,
                        "source": "local_model",
                    },
                ]
            }
        }
    )


class CsvColumnMapping(BaseModel):
    """Skema output JSON terstruktur dari LLM untuk pemetaan header kolom CSV/XLSX."""

    date_col: str | None = Field(default=None, description="Nama kolom yang merepresentasikan tanggal transaksi.")
    description_col: str | None = Field(default=None, description="Nama kolom untuk deskripsi produk/catatan transaksi.")
    qty_col: str | None = Field(default=None, description="Nama kolom untuk jumlah/kuantitas item.")
    amount_col: str | None = Field(default=None, description="Nama kolom untuk nominal transaksi.")
    channel_col: str | None = Field(default=None, description="Nama kolom untuk channel penjualan jika tersedia.")
    payment_method_col: str | None = Field(default=None, description="Nama kolom untuk metode pembayaran jika tersedia.")


class CatalogProductItem(BaseModel):
    """Item katalog produk minimal dari backend untuk pencocokan produk pintar."""

    id: str = Field(..., min_length=1, description="ID unik produk di database.")
    name: str = Field(..., min_length=1, description="Nama produk di katalog.")

    model_config = ConfigDict(
        json_schema_extra={
            "example": {"id": "prod_001", "name": "Crispy Jamur Balado"}
        }
    )


class ImportedTransaction(BaseModel):
    """Satu baris transaksi ternormalisasi pada respons POST /api/v1/ai/import-csv."""

    date: str = Field(..., description="Tanggal transaksi ternormalisasi (format `YYYY-MM-DD`).")
    description: str = Field(..., description="Deskripsi produk atau catatan transaksi.")
    qty: int = Field(ge=1, description="Kuantitas item (minimal `1`).")
    amount: int = Field(..., description="Total nominal transaksi dalam Rupiah (bilangan bulat).")
    type: TransactionType = Field(..., description="Tipe transaksi (`INCOME` atau `EXPENSE`).")
    category: str = Field(..., description="Kategori hasil prediksi model lokal.")
    channel: SalesChannelType = Field(..., description="Channel penjualan (`OFFLINE`, `SHOPEE`, `GRAB`, atau `WHATSAPP`).")
    paymentMethod: PaymentMethodType = Field(..., description="Metode pembayaran (`CASH`, `QRIS`, atau `TRANSFER`).")
    matchedProductId: str | None = Field(default=None, description="ID produk yang cocok dari `catalog` (jika dikirim dan ditemukan kecocokan).")
    matchedProductName: str | None = Field(default=None, description="Nama produk yang cocok dari `catalog` (jika ditemukan).")


class ImportCsvResponse(BaseModel):
    """Skema respons untuk endpoint POST /api/v1/ai/import-csv."""

    total_rows: int = Field(..., description="Jumlah total baris transaksi yang berhasil diproses.")
    transactions: list[ImportedTransaction] = Field(..., description="Daftar transaksi yang sudah dinormalisasi dan dikategorikan.")

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "total_rows": 2,
                "transactions": [
                    {
                        "date": "2026-05-01",
                        "description": "Crispy Jamur Balado",
                        "qty": 2,
                        "amount": 36000,
                        "type": "INCOME",
                        "category": "Penjualan Produk",
                        "channel": "SHOPEE",
                        "paymentMethod": "QRIS",
                        "matchedProductId": "prod_001",
                        "matchedProductName": "Crispy Jamur Balado",
                    },
                    {
                        "date": "2026-05-01",
                        "description": "Beli minyak goreng 5L",
                        "qty": 1,
                        "amount": 95000,
                        "type": "EXPENSE",
                        "category": "Bahan Baku",
                        "channel": "OFFLINE",
                        "paymentMethod": "CASH",
                        "matchedProductId": None,
                        "matchedProductName": None,
                    },
                ],
            }
        }
    )


class FinancialSummaryRequest(BaseModel):
    """Payload permintaan untuk membuat ringkasan keuangan eksekutif via LLM."""

    period: str = Field(..., min_length=1, description="Periode laporan keuangan (mis. `Mei 2026` atau `2026-05-01 s/d 2026-05-31`).")
    total_revenue: float = Field(..., description="Total pemasukan/omzet pada periode tersebut (Rupiah).")
    total_expense: float = Field(..., description="Total pengeluaran/beban operasional pada periode tersebut (Rupiah).")
    net_profit: float = Field(..., description="Laba bersih (`total_revenue - total_expense`) dalam Rupiah.")
    top_branch: str = Field(..., min_length=1, description="Nama cabang dengan performa penjualan tertinggi.")
    best_selling_product: str = Field(..., min_length=1, description="Nama produk terlaris pada periode tersebut.")
    top_payment_method: str = Field(..., min_length=1, description="Metode pembayaran yang paling sering digunakan.")

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "period": "Mei 2026",
                "total_revenue": 45000000,
                "total_expense": 18500000,
                "net_profit": 26500000,
                "top_branch": "Cabang Margonda Depok",
                "best_selling_product": "Crispy Jamur Balado",
                "top_payment_method": "QRIS",
            }
        }
    )


class FinancialSummaryResponse(BaseModel):
    """Skema respons ringkasan keuangan eksekutif dan rekomendasi bisnis."""

    summary: str = Field(..., description="Ringkasan performa keuangan eksekutif yang dihasilkan oleh LLM.")
    recommendation: str = Field(..., description="Rekomendasi bisnis yang konkret dan dapat ditindaklanjuti berdasarkan metrik.")

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "summary": "Pada periode Mei 2026, total pendapatan mencapai Rp45.000.000 dengan laba bersih Rp26.500.000 (margin 58,9%). Cabang Margonda Depok menjadi penyumbang performa tertinggi dengan produk unggulan Crispy Jamur Balado dan dominasi pembayaran QRIS.",
                "recommendation": "Pertahankan stok bahan baku Crispy Jamur Balado terutama di Cabang Margonda Depok, serta buat paket bundling promo khusus pengguna QRIS untuk meningkatkan nilai rata-rata transaksi di cabang lainnya.",
            }
        }
    )
