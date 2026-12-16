# CrunchyGreen

Aplikasi Point of Sale (POS) multi-cabang berbasis web dengan arsitektur monorepo menggunakan Next.js, Express.js, BullMQ Worker, FastAPI AI Service, Prisma, PostgreSQL (Supabase), dan Redis (Upstash).

---

## Tech Stack

| Technology | Description |
|---|---|
| Next.js | Frontend framework (App Router) |
| React | UI library |
| Express.js | Backend REST API & SSE realtime stream |
| BullMQ | Background job queue untuk email notifikasi |
| FastAPI (Python 3.11+) | AI Microservice (`apps/ai-service`) |
| Scikit-Learn & Pandas | Klasifikasi transaksi & pemrosesan CSV |
| Google Gemini API | Smart CSV Column Mapper & Financial Summary |
| TypeScript | Programming language |
| pnpm & Turborepo | Package manager & monorepo build system |
| Prisma ORM | Shared database ORM (`@crunchygreen/database`) |
| Supabase PostgreSQL | Relational database |
| Upstash Redis | Caching, session/cooldown state, Pub/Sub & queue (`@crunchygreen/redis`) |
| Cloudinary | Media & product image storage |

---

## Deployment & Hosting Architecture

| Service / Component | Workspace | Hosting Platform | Notes |
|---|---|---|---|
| **Frontend Web** | `apps/web` | **Vercel** | Next.js production deployment |
| **Backend REST API** | `apps/api` | **VPS (Docker)** | Containerized Express API + Nginx & SSL |
| **Background Worker** | `apps/worker` | **VPS (Docker)** | Containerized BullMQ consumer |
| **AI Microservice** | `apps/ai-service` | **Railway** | Python FastAPI service |
| **Database** | `@crunchygreen/database` | **Supabase** | Managed PostgreSQL |
| **Cache & Queue** | `@crunchygreen/redis` | **Upstash** | Managed Serverless Redis |

---

## Getting Started

### 1. Prerequisites

Pastikan sudah menginstal:

- Node.js (LTS v20+)
- Git
- pnpm
- Python 3.11+ (untuk `apps/ai-service`)

Cek instalasi:

```bash
node -v
git --version
pnpm -v
python --version

```

### 2. Clone Repository

```bash
git clone [https://github.com/Ariffadillahh/CrunchyGreen.git](https://github.com/Ariffadillahh/CrunchyGreen.git)
cd CrunchyGreen

```

### 3. Install Dependencies

Install seluruh dependensi Node.js monorepo:

```bash
pnpm install

```

Untuk **`apps/ai-service`**, buat virtual environment Python dan install dependensi:

```bash
cd apps/ai-service
python -m venv .venv
# Windows (PowerShell): .\.venv\Scripts\Activate.ps1
# Linux/macOS/WSL: source .venv/bin/activate
pip install -r requirements.txt
cd ../..

```

### 4. Environment Configuration

Setiap workspace dan root monorepo sudah dilengkapi file `.env.example` sebagai template (lihat lokasi masing-masing di **Project Structure**). Salin `.env.example` menjadi `.env` pada root dan setiap aplikasi, lalu isi sesuai credentials environment kamu:

```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/worker/.env.example apps/worker/.env
cp apps/web/.env.example apps/web/.env
cp apps/ai-service/.env.example apps/ai-service/.env

```

> **Catatan:** Pastikan seluruh file `.env` sudah terisi dan disimpan sebelum menjalankan perintah database maupun server.

### 5. Database Setup

Generate Prisma Client pada shared package `@crunchygreen/database`:

```bash
pnpm --filter @crunchygreen/database db:generate

```

Jalankan migration ke database:

```bash
pnpm --filter @crunchygreen/database db:deploy

```

### 6. Run Development Server

```bash
pnpm dev

```

Frontend (`web`), Backend API (`api`), Background Worker (`worker`), dan shared packages akan berjalan secara bersamaan melalui Turborepo.

### Local Development URLs

| Application | URL |
| --- | --- |
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:5000/api |
| Backend Health Check | http://localhost:5000/health |
| AI Service | http://localhost:7860 |
| AI Service Health Check | http://localhost:7860/health |
| AI Service Docs (Swagger) | http://localhost:7860/docs |

---

## Project Structure

```text
CrunchyGreen/
├── apps/
│   ├── web/                        # Next.js frontend (Vercel)
│   │   └── .env.example
│   ├── api/                        # Express.js REST API & SSE stream (VPS Docker)
│   │   ├── src/
│   │   │   ├── config/
│   │   │   ├── controllers/
│   │   │   ├── lib/
│   │   │   ├── middlewares/
│   │   │   ├── queues/
│   │   │   ├── repositories/
│   │   │   ├── routes/
│   │   │   ├── schema/
│   │   │   ├── services/
│   │   │   ├── utils/
│   │   │   └── app.ts
│   │   └── .env.example
│   ├── worker/                     # BullMQ background worker (VPS Docker)
│   │   ├── src/
│   │   │   ├── lib/
│   │   │   ├── workers/
│   │   │   └── index.ts
│   │   └── .env.example
│   └── ai-service/                 # Python FastAPI AI microservice (Railway)
│       ├── app/                    # FastAPI app, config, preprocessing, services
│       ├── dataset/                # Dataset referensi Excel
│       ├── dokumen/                # Dokumen arsitektur & kontrak API
│       ├── experiments/            # Notebook training (Colab-ready)
│       ├── models/                 # Model terlatih (.joblib)
│       ├── task/                   # Task breakdown pengembangan
│       ├── tests/                  # Unit & integration tests (pytest)
│       └── .env.example
│
├── packages/
│   ├── database/                   # Shared Prisma schema & client (@crunchygreen/database)
│   │   └── prisma/
│   └── redis/                      # Shared Redis & BullMQ connection (@crunchygreen/redis)
│
├── .env.example                    # Template shared database & Redis credentials
├── Dockerfile
├── docker-compose.yml
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
└── turbo.json

```

---

## AI Auto-Categorizer — Model Comparison & Evaluation

Evaluasi model klasifikasi teks lokal pada `apps/ai-service/experiments/model_comparison.ipynb` menggunakan gabungan dataset `Transaksi_Harian` (120 baris) dan `Sample_Catatan_AE` (10 baris) dari `Dummy_Dataset_Crunchy_Green_Asah2026.xlsx` (total **130 baris**, 9 kategori transaksi), diproses dengan `clean_text()`, dan dibagi **80% Train (104 baris) / 20% Test (26 baris)** (`stratify=y`, `random_state=42`).

| Model | Pipeline | Accuracy | Macro F1-Score | Inference Time (ms) — 26 Test Samples | Inference Time (ms/sample) | Status |
| --- | --- | --- | --- | --- | --- | --- |
| Baseline | `TfidfVectorizer()` + `MultinomialNB()` | 0.5769 (57.69%) | 0.5098 | 0.3731 ms | 0.0144 ms | - |
| Kandidat Utama | `TfidfVectorizer()` + `LinearSVC(random_state=42)` | **1.0000 (100.00%)** | **1.0000** | **0.3699 ms** | **0.0142 ms** | Terpilih (`models/categorizer_model.joblib`) |

### Alasan Pemilihan Model

* **Performa unggul di seluruh kategori (termasuk kelas minoritas):** `LinearSVC` mencapai Accuracy **1.0000** dan Macro F1-Score **1.0000**, jauh mengungguli `MultinomialNB` (Accuracy **0.5769**, Macro F1 **0.5098**) yang gagal memprediksi kelas dengan jumlah sampel sedikit maupun fitur yang berdekatan (`Marketing & Iklan`, `Operasional Toko`, dan `Penjualan WhatsApp` bernilai F1 `0.00` pada `MultinomialNB`).
* **Cocok untuk fitur TF-IDF berdimensi tinggi pada teks pendek:** Catatan kasir berbentuk teks pendek dan sparse; SVM linear mampu mencari hyperplane pemisah antar kategori secara lebih efektif dibanding asumsi independensi bersyarat pada Naive Bayes yang sensitif terhadap ketidakseimbangan frekuensi kelas.
* **Latensi sangat rendah:** Waktu inferensi `LinearSVC` tetap sub-milidetik (`0.3699 ms` untuk 26 sampel uji atau `~0.0142 ms` per transaksi), sehingga cepat untuk melayani endpoint FastAPI lokal tanpa bergantung pada kuota API eksternal.

### Evaluasi Dataset Update 1000 Rows (`model_comparison_1000rows.ipynb`)

Eksperimen pada `apps/ai-service/experiments/model_comparison_1000rows.ipynb` menggunakan gabungan sheet `Transaksi_Harian` (1.000 baris) dan `Sample_Catatan_AE` (1.000 baris) dari `Dummy_Dataset_Crunchy_Green_1000rows_Asah2026.xlsx` (total **2.000 baris**, 1.973 teks unik, 8 kategori transaksi — termasuk variasi typo dan singkatan kasir), diproses dengan `clean_text()`, lalu dibagi **80% Train (1.600 baris) / 20% Test (400 baris)** (`stratify=y`, `random_state=42`).

| Model | Pipeline | Accuracy | Macro F1-Score | Inference Time (ms) — 400 Test Samples | Inference Time (ms/sample) | Status |
|---|---|---|---|---|---|---|
| Baseline | `TfidfVectorizer()` + `MultinomialNB()` | 0.9750 (97.50%) | 0.9867 | 1.3814 ms | 0.0035 ms | - |
| Kandidat Utama | `TfidfVectorizer()` + `LinearSVC(random_state=42)` | **0.9925 (99.25%)** | **0.9957** | 1.3968 ms | 0.0035 ms | Terpilih (`models/categorizer_model_1000rows.joblib`) |

- **Alasan Pemilihan:** Pada dataset yang jauh lebih bervariasi dan mengandung typo/singkatan nyata, `LinearSVC` tetap unggul di seluruh kategori (**99.25% Accuracy**, **0.9957 Macro F1**) dibanding `MultinomialNB` (**97.50% Accuracy**, **0.9867 Macro F1**), khususnya dalam membedakan kanal penjualan (`Penjualan Shopee`, `Penjualan Grab`, `Penjualan Offline`) dengan waktu inferensi tetap ~`0.0035 ms` per transaksi. Model dataset lama (`models/categorizer_model.joblib`) tetap dipertahankan terpisah.

---

## Available Commands

| Command | Description |
| --- | --- |
| `pnpm dev` | Menjalankan seluruh aplikasi (`web`, `api`, `worker`) |
| `pnpm build` | Build seluruh aplikasi dan shared packages |
| `pnpm lint` | Menjalankan linting di seluruh workspace |
| `pnpm check-types` | Memeriksa TypeScript di seluruh workspace |
| `pnpm --filter @crunchygreen/database db:generate` | Generate Prisma Client |
| `pnpm --filter @crunchygreen/database db:migrate -- --name <name>` | Membuat migration baru |
| `pnpm --filter @crunchygreen/database db:deploy` | Menjalankan migration ke database |
| `pnpm --filter @crunchygreen/database db:studio` | Membuka Prisma Studio |
| `pnpm --filter @crunchygreen/ai-service test` | Menjalankan pytest AI service |

---

## Security Notes

* Jangan commit file `.env` di root maupun di dalam folder `apps/*`.
* Jangan membagikan credentials database, Redis, SMTP, Cloudinary, maupun secret JWT.
* Pastikan seluruh environment variables sudah dikonfigurasi dengan benar sebelum menjalankan aplikasi.

---

**Happy Coding Team A26-CS008! 🚀**
