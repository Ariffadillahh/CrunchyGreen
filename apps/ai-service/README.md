

# CrunchyGreen AI Service

Microservice FastAPI untuk otomasi pencatatan transaksi kasir, impor laporan penjualan, dan ringkasan keuangan eksekutif pada sistem POS multi-cabang **CrunchyGreen** menggunakan kombinasi model ML lokal (`TfidfVectorizer` + `LinearSVC`) dan LLM (Google Gemini / OpenRouter).

## Permasalahan yang Diselesaikan

Dalam operasional harian UMKM F&B multi-cabang seperti CrunchyGreen, pencatatan transaksi sering menghadapi tiga kendala utama:
1. **Catatan kasir berbentuk teks bebas & singkatan:** Kasir atau admin sering mencatat transaksi secara cepat (mis. `"2x Crispy Jamur Balado + Es Teh Manis"`, `"beli tepung sm butter 250rb tf bca"`), sehingga sulit dikelompokkan ke kategori `INCOME`/`EXPENSE`, dipecah per item, dicocokkan ke katalog harga cabang, maupun divalidasi stoknya secara otomatis.
   - **Solusi:** Model ML lokal (`LinearSVC`) memprediksi kategori & tipe transaksi secara instan, lalu LLM mengekstrak item, channel dinamis, dan metode pembayaran yang langsung dicocokkan ke tabel `BranchProduct` & `Product` di PostgreSQL.
2. **Format ekspor CSV/XLSX marketplace yang beragam:** Laporan penjualan dari Shopee, Grab, GoFood, atau POS offline memiliki nama header kolom yang berbeda-beda sehingga menyulitkan impor massal ke database.
   - **Solusi:** LLM memetakan header kolom otomatis (1x per file), model ML lokal mengkategorikan seluruh baris secara batch, lalu item dicocokkan ke harga cabang di PostgreSQL untuk menghitung `totalAmount`.
3. **Rekap & insight keuangan manual:** Pemilik usaha membutuhkan ringkasan arus kas periodik dan rekomendasi operasional yang cepat tanpa harus menganalisis tabel transaksi secara manual.
   - **Solusi:** LLM menghasilkan ringkasan eksekutif (`summary`) dan saran operasional (`recommendation`) dari metrik keuangan periode berjalan.

## Sumber Data, API, dan Library yang Digunakan

- **Dataset Training & Referensi:** `dataset/Dummy_Dataset_Crunchy_Green_Asah2026.xlsx` (2.000 baris: gabungan sheet `Transaksi_Harian` 1.000 baris dan `Sample_Catatan_AE` 1.000 baris, dengan variasi typo dan singkatan kasir, disediakan oleh tim Data Science Asah 2026).
- **Database Katalog Produk:** PostgreSQL (Supabase) melalui tabel `Product` dan `BranchProduct` (akses read-only via `DATABASE_URL`).
- **API Model Generatif (LLM):**
  - [Google Gemini API](https://ai.google.dev/) (`gemini-3.5-flash-lite` & `gemini-3.5-flash` via `google-genai`)
  - [OpenRouter API](https://openrouter.ai/) (`openrouter/free`) / DeepSeek OpenAI-compatible API sebagai fallback chain
- **Library Utama (`requirements.txt`):** `fastapi`, `uvicorn`, `pydantic`, `pydantic-settings`, `scikit-learn`, `joblib`, `pandas`, `openpyxl`, `google-genai`, `httpx`, `psycopg[binary]`.

## Tahapan Preprocessing Data (`app/preprocessing.py`)

Sebelum teks catatan transaksi masuk ke vectorizer TF-IDF dan model `LinearSVC`, fungsi `clean_text()` menerapkan tahapan berikut:
1. **Case folding:** Mengubah seluruh teks menjadi huruf kecil (*lowercase*).
2. **Normalisasi mata uang & nominal:** Menghapus prefiks `Rp` / `Rp.` dan mengonversi singkatan rupiah (`150rb`, `150k` → `150000`; `1.5jt` → `1500000`) serta menghapus titik pemisah ribuan (`340.500` → `340500`).
3. **Pembersihan karakter:** Menghapus tanda baca, simbol (`@`, `&`, `(`, `)`, `-`), dan karakter non-alfanumerik.
4. **Ekspansi singkatan kasir Indonesia (`CASHIER_ABBREVIATIONS`):** Mengubah singkatan umum seperti `tf`/`trf` → `transfer`, `sm` → `sama`, `byr` → `bayar`, `wa` → `whatsapp`, `gofood`/`gojek` → `grab`, dll.
5. **Collapse whitespace:** Merapikan spasi berlebih menjadi satu spasi tunggal.

## Evaluasi & Komparasi Model Lokal

Eksperimen pada [model_comparison.ipynb](experiments/model_comparison.ipynb) menggunakan gabungan sheet `Transaksi_Harian` (1.000 baris) dan `Sample_Catatan_AE` (1.000 baris) dari `dataset/Dummy_Dataset_Crunchy_Green_Asah2026.xlsx` (total **2.000 baris**, 1.973 teks unik, 8 kategori), dibersihkan dengan `clean_text()`, lalu dibagi **80% Train (1.600 baris) / 20% Test (400 baris)** (`stratify=y`, `random_state=42`).

| Model | Pipeline | Accuracy | Macro F1-Score | Inference Time (ms) — 400 Test Samples | Inference Time (ms/sample) | Status |
|---|---|---|---|---|---|---|
| Baseline | `TfidfVectorizer()` + `MultinomialNB()` | 0.9750 (97.50%) | 0.9867 | 1.3814 ms | 0.0035 ms | - |
| Kandidat Utama | `TfidfVectorizer()` + `LinearSVC(random_state=42)` | **0.9925 (99.25%)** | **0.9957** | 1.3968 ms | 0.0035 ms | Terpilih (`models/categorizer_model.joblib`) |

**Alasan pemilihan:** `LinearSVC` mengungguli `MultinomialNB` pada seluruh metrik (**99.25% Accuracy**, **0.9957 Macro F1** dibanding **97.50% Accuracy**, **0.9867 Macro F1**) pada catatan kasir yang beragam dengan singkatan/typo, khususnya dalam membedakan kanal penjualan (`Penjualan Shopee`, `Penjualan Grab`, `Penjualan Offline`) dengan waktu inferensi sub-milidetik (`~0.0035 ms` per sampel).

## Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/` | - | Metadata service & link dokumentasi |
| `GET` | `/health` | - | Status service, kesiapan model lokal, dan konfigurasi LLM |
| `POST` | `/api/v1/ai/categorize` | `X-API-Key` | Kategorisasi 1–200 catatan transaksi (`INCOME`/`EXPENSE`), ekstraksi item, pencocokan katalog DB & validasi stok cabang |
| `POST` | `/api/v1/ai/import-csv` | `X-API-Key` | Mapping kolom CSV/XLSX (1x LLM) + kategorisasi batch (`.joblib`) + pencocokan katalog & harga cabang DB (tanpa cek stok) + `totalAmount` |
| `POST` | `/api/v1/ai/financial-summary` | `X-API-Key` | Ringkasan arus kas & rekomendasi operasional eksekutif via LLM |
