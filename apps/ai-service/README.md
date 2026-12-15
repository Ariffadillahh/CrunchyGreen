---
title: CrunchyGreen AI Service
colorFrom: green
colorTo: emerald
sdk: docker
app_port: 7860
pinned: false
---

# CrunchyGreen AI Service

Microservice FastAPI untuk otomasi pencatatan transaksi kasir, impor laporan penjualan, dan ringkasan keuangan eksekutif pada sistem POS multi-cabang **CrunchyGreen** menggunakan kombinasi model ML lokal (`TfidfVectorizer` + `LinearSVC`) dan LLM (Google Gemini / OpenRouter).

## Permasalahan yang Diselesaikan

Dalam operasional harian UMKM F&B multi-cabang seperti CrunchyGreen, pencatatan transaksi sering menghadapi tiga kendala utama:
1. **Catatan kasir berbentuk teks bebas (unstructured text):** Kasir atau admin sering mencatat transaksi secara cepat dengan singkatan informal (mis. `"2x Crispy Jamur Balado + Es Teh Manis"`, `"beli tepung sm butter 250rb tf bca"`), sehingga sulit langsung dikelompokkan ke kategori pemasukan/pengeluaran, dicocokkan ke katalog produk & stok cabang, maupun dihitung nominalnya.
2. **Format ekspor CSV/XLSX marketplace yang beragam:** Laporan penjualan dari Shopee, Grab, GoFood, atau POS offline memiliki nama header kolom yang berbeda-beda sehingga membutuhkan pemetaan kolom otomatis sebelum masuk ke database.
3. **Rekap & insight keuangan manual:** Pemilik usaha membutuhkan ringkasan arus kas periodik dan rekomendasi operasional yang cepat tanpa harus menganalisis tabel transaksi secara manual.

## Sumber Data, API, dan Library yang Digunakan

- **Dataset Training & Referensi:** `dataset/Dummy_Dataset_Crunchy_Green_Asah2026.xlsx` (sheet `Transaksi_Harian`, `Sample_Catatan_AE`, dan `Daftar_Menu_Produk` yang disediakan oleh tim Data Science Asah 2026).
- **Database Katalog Produk:** PostgreSQL (Supabase) melalui tabel `Product` dan `BranchProduct` (akses read-only).
- **API Model Generatif (LLM):**
  - [Google Gemini API](https://ai.google.dev/) (`gemini-3.5-flash-lite` & `gemini-3.5-flash` via `google-genai`)
  - [OpenRouter API](https://openrouter.ai/) / DeepSeek OpenAI-compatible API sebagai fallback chain
- **Library Utama (`requirements.txt`):** `fastapi`, `uvicorn`, `pydantic`, `pydantic-settings`, `scikit-learn`, `joblib`, `pandas`, `openpyxl`, `google-genai`, `httpx`, `psycopg[binary]`.

## Evaluasi & Komparasi Model Lokal

Eksperimen pada [model_comparison.ipynb](experiments/model_comparison.ipynb) menggunakan gabungan sheet `Transaksi_Harian` (120 baris) dan `Sample_Catatan_AE` (10 baris) dari `dataset/Dummy_Dataset_Crunchy_Green_Asah2026.xlsx` (total **130 baris**, 9 kategori), dibersihkan dengan `clean_text()`, lalu dibagi **80% Train (104 baris) / 20% Test (26 baris)** (`stratify=y`, `random_state=42`).

| Model | Pipeline | Accuracy | Macro F1-Score | Inference Time (ms) — 26 Test Samples | Inference Time (ms/sample) | Status |
|---|---|---|---|---|---|---|
| Baseline | `TfidfVectorizer()` + `MultinomialNB()` | 0.5769 (57.69%) | 0.5098 | 0.3731 ms | 0.0144 ms | - |
| Kandidat Utama | `TfidfVectorizer()` + `LinearSVC(random_state=42)` | **1.0000 (100.00%)** | **1.0000** | **0.3699 ms** | **0.0142 ms** | Terpilih (`models/categorizer_model.joblib`) |

**Alasan pemilihan:** `LinearSVC` mengungguli `MultinomialNB` pada seluruh metrik, terutama dalam menangani kelas minoritas dan fitur TF-IDF teks pendek yang sparse (sedangkan `MultinomialNB` bernilai F1 `0.00` pada 3 kelas), dengan waktu inferensi sub-milidetik (`0.3699 ms` untuk 26 sampel).

### Dataset Update 1000 Rows (`model_comparison_1000rows.ipynb`)

Eksperimen pada [model_comparison_1000rows.ipynb](experiments/model_comparison_1000rows.ipynb) menggunakan gabungan sheet `Transaksi_Harian` (1.000 baris) dan `Sample_Catatan_AE` (1.000 baris) dari `dataset/Dummy_Dataset_Crunchy_Green_1000rows_Asah2026.xlsx` (total **2.000 baris**, 1.973 teks unik, 8 kategori), dibersihkan dengan `clean_text()`, lalu dibagi **80% Train (1.600 baris) / 20% Test (400 baris)** (`stratify=y`, `random_state=42`).

| Model | Pipeline | Accuracy | Macro F1-Score | Inference Time (ms) — 400 Test Samples | Inference Time (ms/sample) | Status |
|---|---|---|---|---|---|---|
| Baseline | `TfidfVectorizer()` + `MultinomialNB()` | 0.9750 (97.50%) | 0.9867 | 1.3814 ms | 0.0035 ms | - |
| Kandidat Utama | `TfidfVectorizer()` + `LinearSVC(random_state=42)` | **0.9925 (99.25%)** | **0.9957** | 1.3968 ms | 0.0035 ms | Terpilih (`models/categorizer_model_1000rows.joblib`) |

**Alasan pemilihan:** `LinearSVC` tetap lebih akurat (**99.25% Accuracy**, **0.9957 Macro F1**) dibanding `MultinomialNB` (**97.50% Accuracy**, **0.9867 Macro F1**) pada catatan kasir yang beragam dengan singkatan/typo, dengan latensi tetap ~`0.0035 ms` per sampel. Model lama (`models/categorizer_model.joblib`) tetap disimpan terpisah.

## Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/` | - | Metadata service & link dokumentasi |
| `GET` | `/health` | - | Status service, kesiapan model lokal, dan konfigurasi LLM |
| `POST` | `/api/v1/ai/categorize` | `X-API-Key` | Kategorisasi 1–200 catatan transaksi (`INCOME`/`EXPENSE`), ekstraksi item, pencocokan katalog DB & validasi stok cabang |
| `POST` | `/api/v1/ai/import-csv` | `X-API-Key` | Mapping kolom CSV/XLSX (1x LLM) + kategorisasi batch (`.joblib`) + pencocokan katalog & harga cabang DB (tanpa cek stok) + `totalAmount` |
| `POST` | `/api/v1/ai/financial-summary` | `X-API-Key` | Ringkasan arus kas & rekomendasi operasional eksekutif via LLM |

## Arsitektur LLM Multi-Provider (Track B)

`app/services/llm_client.py` menggunakan *Structured JSON Output* (Pydantic Schema) dengan *fallback chain*:
- **Primary:** Google Gemini (`gemini-3.5-flash-lite` via `google-genai`)
- **Fallback 1:** Google Gemini (`gemini-3.5-flash`)
- **Fallback 2:** DeepSeek / OpenAI-compatible (`DEEPSEEK_API_KEY`, `DEEPSEEK_BASE_URL`, `DEEPSEEK_MODEL`)
- **Testing:** `LLM_PROVIDER=mock` untuk pengujian lokal/CI tanpa kuota API.

## Menjalankan Secara Lokal

### Python (Virtual Environment)

```bash
cd apps/ai-service
python3.11 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 7860
```

### Docker

```bash
cd apps/ai-service
docker build -t crunchygreen-ai-service .
docker run --rm -p 7860:7860 --env-file .env crunchygreen-ai-service
```

## Deploy ke Hugging Face Spaces (Docker SDK)

1. Buat Space baru di Hugging Face dengan **SDK: Docker** (Space port default `7860`).
2. Tambahkan **Variables and Secrets** di **Settings → Variables and secrets** pada Space:
   - `AI_SERVICE_API_KEY` (Secret — wajib untuk endpoint `/api/v1/ai/*`)
   - `ALLOWED_ORIGINS` (Variable — comma-separated domain Express/Next.js di produksi)
   - `LLM_PROVIDER` (Variable — misal `mock`, `gemini`, atau `deepseek`)
   - `GEMINI_API_KEY` (Secret — isi jika `LLM_PROVIDER=gemini`)
   - `DEEPSEEK_API_KEY` (Secret — opsional untuk fallback DeepSeek / OpenRouter)
3. Push isi direktori `apps/ai-service` ke remote repository Hugging Face Space (misal menggunakan `git subtree push --prefix apps/ai-service <hf-remote> main` atau push langsung dari folder `apps/ai-service`).
4. Setelah build selesai, verifikasi melalui `https://<username>-<space-name>.hf.space/health` dan `https://<username>-<space-name>.hf.space/docs`.
