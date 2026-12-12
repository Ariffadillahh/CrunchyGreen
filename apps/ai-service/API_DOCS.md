# Dokumentasi API — CrunchyGreen AI Service

Microservice AI untuk **CrunchyGreen POS Multi-Branch (Asah 2026 Capstone)**.

- **Base URL (Local):** `http://localhost:8000`
- **Swagger UI:** `/docs`
- **ReDoc:** `/redoc`
- **OpenAPI JSON:** `/openapi.json`
- **Markdown Raw (Copy-All):** `/docs/markdown`

---

## Autentikasi

Semua endpoint di bawah grup **AI Services** (`/api/v1/ai/*`) wajib menyertakan header berikut:

| Header | Wajib | Keterangan |
| --- | --- | --- |
| `X-API-Key` | Ya (untuk `/api/v1/ai/*`) | API key internal service-to-service (`AI_SERVICE_API_KEY`). |

Endpoint publik (`GET /` dan `GET /health`) **tidak** memerlukan `X-API-Key`.

---

## Ringkasan Endpoint

| Method | Endpoint | Auth | Deskripsi Singkat |
| --- | --- | --- | --- |
| `GET` | `/` | Tidak | Metadata dasar layanan & tautan dokumentasi |
| `GET` | `/health` | Tidak | Status kesehatan server, kesiapan model ML, & konfigurasi LLM |
| `POST` | `/api/v1/ai/categorize` | `X-API-Key` | Kategorisasi & ekstraksi item 1–200 catatan transaksi |
| `POST` | `/api/v1/ai/import-csv` | `X-API-Key` | Impor & normalisasi file `.csv` / `.xlsx` via LLM + ML |
| `POST` | `/api/v1/ai/financial-summary` | `X-API-Key` | Ringkasan keuangan eksekutif & rekomendasi via LLM |

---

## Format Error Standar

Semua error `HTTPException` (`400`, `401`, `422` custom, `502`, `503`) mengembalikan JSON:

```json
{
  "detail": "Pesan penjelasan error"
}
```

Khusus error validasi skema Pydantic (`422 Unprocessable Entity` bawaan FastAPI), `detail` berupa array objek validasi per field:

```json
{
  "detail": [
    {
      "type": "string_too_short",
      "loc": ["body", "text"],
      "msg": "String should have at least 1 character",
      "input": ""
    }
  ]
}
```

---

## Detail Endpoint

### 1. `GET /` — Informasi Dasar Layanan

- **Auth:** Tidak perlu

#### Response `200 OK`

```json
{
  "service": "CrunchyGreen AI Service",
  "version": "1.0.0",
  "health": "/health",
  "docs": "/docs"
}
```

---

### 2. `GET /health` — Cek Kesehatan Layanan

- **Auth:** Tidak perlu

#### Response `200 OK`

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `status` | `string` | Status kesehatan server (`"ok"`). |
| `model_loaded` | `boolean` | `true` jika model ML kategorisasi lokal sudah termuat di memori. |
| `llm_provider` | `string` | Provider LLM aktif yang dikonfigurasi (mis. `"gemini"`, `"openrouter"`, `"openai"`). |
| `llm_configured` | `boolean` | `true` jika API key provider LLM sudah terkonfigurasi. |

```json
{
  "status": "ok",
  "model_loaded": true,
  "llm_provider": "gemini",
  "llm_configured": true
}
```

---

### 3. `POST /api/v1/ai/categorize` — Kategorisasi & Ekstraksi Item Catatan Transaksi (1 - 200 Item)

Memprediksi kategori dan tipe transaksi (`INCOME` / `EXPENSE`) untuk satu atau banyak catatan transaksi (1–200 item) menggunakan model ML lokal, mengambil katalog produk aktif cabang (`branchId`) dari PostgreSQL (1x query per request), lalu mengekstrak `channel`, `paymentMethod`, `items` (dengan harga cabang & subtotal), `unmatchedItems`, dan `totalAmount`.

- **Auth:** Wajib header `X-API-Key`
- **Content-Type:** `application/json`

#### Request Body

| Field | Tipe | Wajib | Aturan | Keterangan |
| --- | --- | --- | --- | --- |
| `branchId` | `string` | Ya | `min_length: 1`, tidak boleh hanya spasi | ID cabang (`Branch.id`) untuk mengambil katalog & harga cabang dari database. |
| `texts` | `string[]` | Ya | `min_length: 1`, `max_length: 200`, tiap item tidak boleh kosong/spasi | Daftar catatan transaksi mentah dari kasir. |

**Contoh Payload (1 atau Banyak Transaksi):**

```json
{
  "branchId": "branch_001",
  "texts": [
    "2x Crispy Jamur Balado + Es Teh Manis",
    "Beli minyak goreng 5 liter 95rb transfer bca"
  ]
}
```

#### Response `200 OK`

- **Response Header:** `X-LLM-Provider-Used` (provider LLM yang digunakan, mis. `gemini:...`, `deepseek:...`, atau `mock`).

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `results` | `CategorizeResult[]` | Daftar hasil kategorisasi berurutan sesuai indeks input `texts`. |

Setiap item di dalam `results` memiliki struktur:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `type` | `"INCOME" \| "EXPENSE"` | Tipe transaksi hasil prediksi. |
| `category` | `string` | Kategori hasil prediksi (mis. `"Penjualan Produk"`, `"Pembelian Bahan Baku"`). |
| `channel` | `string` | Channel penjualan dinamis yang terdeteksi (mis. `"OFFLINE"`, `"SHOPEE"`, `"GRAB"`, `"WHATSAPP"`, `"GOJEK"`, dll.). |
| `paymentMethod` | `"CASH" \| "QRIS" \| "TRANSFER"` | Metode pembayaran yang terdeteksi. |
| `totalAmount` | `integer` | Total nominal transaksi dalam Rupiah (`sum(subtotal)` untuk `INCOME`, nominal teks untuk `EXPENSE`). |
| `items` | `object[]` | Item yang cocok dengan katalog DB (`productId`, `productName`, `qty`, `unitPrice`, `subtotal`). |
| `unmatchedItems` | `object[]` | Item pada transaksi `INCOME` yang tidak cocok dengan katalog (`name`, `qty`). |
| `stockWarnings` | `object[]` | Peringatan stok habis (`stock <= 0`, dikeluarkan dari `items`) atau stok kurang (`0 < stock < qty`). |

```json
{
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
          "subtotal": 36000
        },
        {
          "productId": "prod_005",
          "productName": "Es Teh Manis",
          "qty": 1,
          "unitPrice": 5000,
          "subtotal": 5000
        }
      ],
      "unmatchedItems": [],
      "stockWarnings": []
    },
    {
      "type": "EXPENSE",
      "category": "Pembelian Bahan Baku",
      "channel": "OFFLINE",
      "paymentMethod": "TRANSFER",
      "totalAmount": 95000,
      "items": [],
      "unmatchedItems": [],
      "stockWarnings": []
    }
  ]
}
```

#### Daftar Error

| Status | Kondisi | Contoh Response |
| --- | --- | --- |
| `401` | Header `X-API-Key` tidak ada atau salah | `{"detail": "Invalid or missing X-API-Key header."}` |
| `422` | `branchId` kosong/hanya spasi, atau `texts` kosong / > 200 item / berisi item kosong | `{"detail": "branchId and all transaction texts must be non-blank."}` |
| `503` | Model ML lokal belum termuat atau koneksi DB / `DATABASE_URL` gagal | `{"detail": "Database connection failed while fetching branch products."}` |

---

### 4. `POST /api/v1/ai/import-csv` — Impor & Normalisasi Transaksi dari CSV / XLSX

Mengunggah file laporan transaksi merchant/POS (`.csv` atau `.xlsx`), memetakan kolom secara otomatis via LLM, menormalisasi tanggal/channel/metode pembayaran, mengkategorikan seluruh baris secara batch, serta mencocokkan item ke katalog aktif cabang (`branchId`) di PostgreSQL (tanpa validasi stok).

- **Auth:** Wajib header `X-API-Key`
- **Content-Type:** `multipart/form-data`

#### Request Form-Data

| Field | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `file` | `File` (`.csv` / `.xlsx`) | Ya | File laporan transaksi merchant/POS. |
| `branchId` | `string` | Ya | ID cabang (`Branch.id`) untuk mengambil katalog produk aktif dan harga cabang dari database. |
| `channel` | `string` | Tidak | Override sales channel untuk seluruh baris jika kolom channel tidak ada di file (mis. `OFFLINE`, `SHOPEE`, `GRAB`, `WHATSAPP`, `GOJEK`, dll.). |

**Contoh Request (`curl` `multipart/form-data`):**

```bash
curl -X POST "http://localhost:7860/api/v1/ai/import-csv" \
  -H "X-API-Key: <AI_SERVICE_API_KEY>" \
  -F "file=@laporan_shopee.csv" \
  -F "branchId=217f3fa7-ff67-41ee-afb6-04cfc29ce428" \
  -F "channel=SHOPEE"
```

**Contoh Isi `laporan_shopee.csv`:**

```csv
Tanggal,Produk,Qty,Total,Metode Pembayaran
2026-05-01,Crispy Jamur Balado,2,36000,QRIS
2026-05-01,Beli minyak goreng 5L,1,95000,CASH
```

#### Response Headers (`200 OK`)

| Header | Keterangan |
| --- | --- |
| `X-LLM-Provider-Used` | Nama provider LLM yang digunakan (mis. `gemini:...`, `openrouter:...`, atau `mock`). |

#### Response `200 OK`

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `total_rows` | `integer` | Jumlah total baris transaksi yang berhasil diproses. |
| `totalAmount` | `integer` | Akumulasi total nominal seluruh transaksi dari `results` (Rupiah). |
| `results` | `ImportedTransaction[]` | Daftar hasil transaksi yang sudah dinormalisasi, dikategorikan, dan dicocokkan dengan katalog cabang. |

Detail item di dalam `results`:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `date` | `string` | Tanggal transaksi ternormalisasi (`YYYY-MM-DD`). |
| `type` | `"INCOME" \| "EXPENSE"` | Tipe transaksi hasil prediksi. |
| `category` | `string` | Kategori hasil prediksi model lokal. |
| `channel` | `string` | Channel penjualan dinamis (mis. `"OFFLINE"`, `"SHOPEE"`, `"GRAB"`, `"WHATSAPP"`, `"GOJEK"`, dll.). |
| `paymentMethod` | `"CASH" \| "QRIS" \| "TRANSFER"` | Metode pembayaran. |
| `totalAmount` | `integer` | Total nominal transaksi dalam Rupiah (`sum(subtotal)` DB untuk `INCOME`, nominal CSV untuk `EXPENSE`). |
| `items` | `object[]` | Item yang cocok dengan katalog DB (`productId`, `productName`, `qty`, `unitPrice`, `subtotal`). |
| `unmatchedItems` | `object[]` | Item pada transaksi `INCOME` yang tidak cocok dengan katalog (`name`, `qty`). |

```json
{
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
          "subtotal": 36000
        }
      ],
      "unmatchedItems": []
    },
    {
      "date": "2026-05-01",
      "type": "EXPENSE",
      "category": "Pembelian Bahan Baku",
      "channel": "OFFLINE",
      "paymentMethod": "CASH",
      "totalAmount": 95000,
      "items": [],
      "unmatchedItems": []
    }
  ]
}
```

#### Daftar Error

| Status | Kondisi | Contoh Response |
| --- | --- | --- |
| `400` | Format bukan `.csv`/`.xlsx`, file kosong, encoding tidak didukung, atau kolom deskripsi/nominal/channel tidak ditemukan | `{"detail": "Kolom deskripsi/produk tidak ditemukan di file CSV."}` |
| `401` | Header `X-API-Key` tidak ada atau salah | `{"detail": "Invalid or missing X-API-Key header."}` |
| `422` | Field wajib `file`/`branchId` tidak dikirim atau `branchId` kosong/spasi | `{"detail": "branchId must not be blank."}` |
| `502` | Gagal memetakan kolom file via LLM | `{"detail": "Gagal memetakan kolom CSV via LLM: connection timeout"}` |
| `503` | Model ML lokal belum termuat atau koneksi DB / `DATABASE_URL` gagal | `{"detail": "Database connection failed while fetching branch products."}` |

---

### 5. `POST /api/v1/ai/financial-summary` — Buat Ringkasan Keuangan Eksekutif

Menghasilkan ringkasan performa keuangan eksekutif dan rekomendasi bisnis yang dapat ditindaklanjuti berdasarkan metrik periode tertentu via LLM.

- **Auth:** Wajib header `X-API-Key`
- **Content-Type:** `application/json`

#### Request Body

| Field | Tipe | Wajib | Aturan | Keterangan |
| --- | --- | --- | --- | --- |
| `period` | `string` | Ya | `min_length: 1` | Periode laporan (mis. `"Mei 2026"`). |
| `total_revenue` | `number` | Ya | - | Total pemasukan/omzet dalam Rupiah. |
| `total_expense` | `number` | Ya | - | Total pengeluaran/beban dalam Rupiah. |
| `net_profit` | `number` | Ya | - | Laba bersih dalam Rupiah. |
| `top_branch` | `string` | Ya | `min_length: 1` | Nama cabang dengan performa tertinggi. |
| `best_selling_product` | `string` | Ya | `min_length: 1` | Nama produk terlaris. |
| `top_payment_method` | `string` | Ya | `min_length: 1` | Metode pembayaran paling sering digunakan. |

```json
{
  "period": "Mei 2026",
  "total_revenue": 45000000,
  "total_expense": 18500000,
  "net_profit": 26500000,
  "top_branch": "Cabang Margonda Depok",
  "best_selling_product": "Crispy Jamur Balado",
  "top_payment_method": "QRIS"
}
```

#### Response Headers (`200 OK`)

| Header | Keterangan |
| --- | --- |
| `X-LLM-Provider-Used` | Nama provider LLM yang digunakan (mis. `gemini`, `openrouter`, `openai`, atau `fallback`). |

#### Response `200 OK`

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `summary` | `string` | Ringkasan performa keuangan eksekutif dari LLM. |
| `recommendation` | `string` | Rekomendasi bisnis yang konkret berdasarkan metrik. |

```json
{
  "summary": "Pada periode Mei 2026, total pendapatan mencapai Rp45.000.000 dengan laba bersih Rp26.500.000 (margin 58,9%). Cabang Margonda Depok menjadi penyumbang performa tertinggi dengan produk unggulan Crispy Jamur Balado dan dominasi pembayaran QRIS.",
  "recommendation": "Pertahankan stok bahan baku Crispy Jamur Balado terutama di Cabang Margonda Depok, serta buat paket bundling promo khusus pengguna QRIS untuk meningkatkan nilai rata-rata transaksi di cabang lainnya."
}
```

#### Daftar Error

| Status | Kondisi | Contoh Response |
| --- | --- | --- |
| `401` | Header `X-API-Key` tidak ada atau salah | `{"detail": "Invalid or missing X-API-Key header."}` |
| `422` | Field wajib kosong atau tipe data tidak valid | Array error validasi FastAPI |
| `502` | Gagal menghasilkan ringkasan keuangan via LLM | `{"detail": "Gagal menghasilkan ringkasan keuangan via LLM: upstream error"}` |
