"""Skema Pydantic v2 untuk request, response, dan output terstruktur LLM."""

from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

TransactionType = Literal["INCOME", "EXPENSE"]
PaymentMethodType = Literal["CASH", "QRIS", "TRANSFER"]
SalesChannelType = str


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
    """Payload permintaan kategorisasi dan ekstraksi item untuk 1 hingga 200 catatan transaksi kasir."""

    branchId: str = Field(
        ...,
        min_length=1,
        description="ID cabang (`Branch.id`) untuk mengambil daftar produk aktif dan harga cabang dari database.",
    )
    texts: list[str] = Field(
        ...,
        min_length=1,
        max_length=200,
        description="Daftar catatan transaksi mentah dari kasir (minimal 1 item, maksimal 200 item, tidak boleh ada item kosong/spasi).",
    )

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "branchId": "branch_001",
                    "texts": ["2x Crispy Jamur Balado + Es Teh Manis"],
                },
                {
                    "branchId": "branch_001",
                    "texts": [
                        "2x Crispy Jamur Balado + Es Teh Manis",
                        "Beli minyak goreng 5 liter 95rb transfer bca",
                    ],
                },
            ]
        }
    )


class CategorizeItemResponse(BaseModel):
    """Item produk yang berhasil dicocokkan dengan katalog cabang di database."""

    productId: str = Field(..., description="ID produk di database (`Product.id`).")
    productName: str = Field(..., description="Nama produk resmi di database (`Product.name`).")
    qty: int = Field(..., ge=1, description="Kuantitas item (minimal `1`).")
    unitPrice: int = Field(..., ge=0, description="Harga satuan produk di cabang (`BranchProduct.price`) dalam Rupiah.")
    subtotal: int = Field(..., ge=0, description="Subtotal item (`qty * unitPrice`) dalam Rupiah.")


class UnmatchedItemResponse(BaseModel):
    """Item dari catatan kasir yang tidak ditemukan kecocokannya di katalog cabang."""

    name: str = Field(..., description="Nama item yang diekstrak dari catatan transaksi.")
    qty: int = Field(..., ge=1, description="Kuantitas item (minimal `1`).")


class StockWarningResponse(BaseModel):
    """Peringatan stok produk di cabang ketika stok habis atau tidak mencukupi."""

    productId: str = Field(..., description="ID produk di database (`Product.id`).")
    productName: str = Field(..., description="Nama produk di database (`Product.name`).")
    requestedQty: int = Field(..., ge=1, description="Jumlah pesanan yang diminta pada catatan transaksi.")
    availableStock: int = Field(..., ge=0, description="Jumlah stok tersedia di cabang (`BranchProduct.stock`).")
    message: str = Field(..., description="Pesan peringatan status stok produk.")


class CategorizeResult(BaseModel):
    """Hasil kategorisasi, ekstraksi item katalog DB, dan kalkulasi total untuk satu catatan transaksi."""

    type: TransactionType = Field(..., description="Tipe transaksi hasil prediksi (`INCOME` atau `EXPENSE`).")
    category: str = Field(..., description="Nama kategori hasil prediksi (mis. `Penjualan Produk`, `Pembelian Bahan Baku`).")
    channel: SalesChannelType = Field(..., description="Channel penjualan dinamis (mis. `OFFLINE`, `SHOPEE`, `GRAB`, `WHATSAPP`, `GOJEK`, dll.).")
    paymentMethod: PaymentMethodType = Field(..., description="Metode pembayaran (`CASH`, `QRIS`, atau `TRANSFER`).")
    totalAmount: int = Field(..., ge=0, description="Total nominal transaksi dalam Rupiah.")
    items: list[CategorizeItemResponse] = Field(default_factory=list, description="Daftar item yang cocok dengan katalog produk cabang.")
    unmatchedItems: list[UnmatchedItemResponse] = Field(default_factory=list, description="Daftar item yang tidak cocok dengan katalog produk cabang.")
    stockWarnings: list[StockWarningResponse] = Field(default_factory=list, description="Daftar peringatan stok jika ada menu yang stoknya habis atau kurang.")


class CategorizeResponse(BaseModel):
    """Hasil kategorisasi dan ekstraksi item untuk seluruh daftar catatan transaksi."""

    results: list[CategorizeResult] = Field(
        ...,
        description="Daftar hasil kategorisasi berurutan sesuai indeks input `texts`.",
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "results": [
                    {
                        "type": "INCOME",
                        "category": "Penjualan Produk",
                        "channel": "OFFLINE",
                        "paymentMethod": "CASH",
                        "totalAmount": 41000,
                        "items": [
                            {
                                "productId": "prod_001",
                                "productName": "Crispy Jamur Balado",
                                "qty": 2,
                                "unitPrice": 18000,
                                "subtotal": 36000,
                            },
                            {
                                "productId": "prod_005",
                                "productName": "Es Teh Manis",
                                "qty": 1,
                                "unitPrice": 5000,
                                "subtotal": 5000,
                            },
                        ],
                        "unmatchedItems": [],
                        "stockWarnings": [],
                    }
                ]
            }
        }
    )


class ExtractedLineItem(BaseModel):
    """Skema internal output LLM untuk satu baris item transaksi."""

    productId: str | None = Field(default=None, description="ID produk dari katalog jika cocok, atau null jika tidak cocok.")
    name: str = Field(..., min_length=1, description="Nama item yang disebut di catatan.")
    qty: int = Field(default=1, ge=1, description="Kuantitas item (minimal 1).")


class CategorizeExtraction(BaseModel):
    """Skema internal output JSON terstruktur LLM untuk ekstraksi detail satu transaksi."""

    index: int = Field(default=0, ge=0, description="Indeks catatan transaksi dalam chunk input.")
    channel: SalesChannelType = Field(default="OFFLINE")
    paymentMethod: PaymentMethodType = Field(default="CASH")
    items: list[ExtractedLineItem] = Field(default_factory=list)
    expenseAmount: int = Field(default=0, ge=0)


class BatchCategorizeExtraction(BaseModel):
    """Skema internal output JSON terstruktur LLM untuk ekstraksi batch per chunk."""

    results: list[CategorizeExtraction] = Field(default_factory=list)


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
    type: TransactionType = Field(..., description="Tipe transaksi (`INCOME` atau `EXPENSE`).")
    category: str = Field(..., description="Kategori hasil prediksi model lokal.")
    channel: SalesChannelType = Field(..., description="Channel penjualan dinamis (mis. `OFFLINE`, `SHOPEE`, `GRAB`, `WHATSAPP`, `GOJEK`, dll.).")
    paymentMethod: PaymentMethodType = Field(..., description="Metode pembayaran (`CASH`, `QRIS`, atau `TRANSFER`).")
    totalAmount: int = Field(..., ge=0, description="Total nominal transaksi dalam Rupiah (`sum(subtotal)` untuk `INCOME`, nominal CSV untuk `EXPENSE`).")
    items: list[CategorizeItemResponse] = Field(default_factory=list, description="Daftar item yang cocok dengan katalog produk cabang.")
    unmatchedItems: list[UnmatchedItemResponse] = Field(default_factory=list, description="Daftar item yang tidak cocok dengan katalog produk cabang.")


class ImportCsvResponse(BaseModel):
    """Skema respons untuk endpoint POST /api/v1/ai/import-csv."""

    total_rows: int = Field(..., description="Jumlah total baris transaksi yang berhasil diproses.")
    totalAmount: int = Field(..., ge=0, description="Akumulasi total nominal seluruh transaksi dalam Rupiah (`sum(totalAmount)` dari `results`).")
    results: list[ImportedTransaction] = Field(..., description="Daftar hasil transaksi yang sudah dinormalisasi, dikategorikan, dan dicocokkan dengan katalog cabang.")

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "total_rows": 2,
                "totalAmount": 131000,
                "results": [
                    {
                        "date": "2026-05-01",
                        "type": "INCOME",
                        "category": "Penjualan Produk",
                        "channel": "SHOPEE",
                        "paymentMethod": "QRIS",
                        "totalAmount": 36000,
                        "items": [
                            {
                                "productId": "prod_001",
                                "productName": "Crispy Jamur Balado",
                                "qty": 2,
                                "unitPrice": 18000,
                                "subtotal": 36000,
                            }
                        ],
                        "unmatchedItems": [],
                    },
                    {
                        "date": "2026-05-01",
                        "type": "EXPENSE",
                        "category": "Pembelian Bahan Baku",
                        "channel": "OFFLINE",
                        "paymentMethod": "CASH",
                        "totalAmount": 95000,
                        "items": [],
                        "unmatchedItems": [],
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
