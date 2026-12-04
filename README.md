# CrunchyGreen

Aplikasi Point of Sale (POS) berbasis web dengan arsitektur monorepo menggunakan Next.js, Express.js, Prisma, PostgreSQL (Supabase), dan Redis (Upstash).

## Tech Stack

| Technology | Description |
|---|---|
| Next.js | Frontend framework |
| React | UI library |
| Express.js | Backend REST API |
| TypeScript | Programming language |
| pnpm | Package manager |
| Turborepo | Monorepo build system |
| Prisma ORM | Database ORM |
| Supabase PostgreSQL | Relational database |
| Upstash Redis | Caching dan token management |
| FastAPI (Python 3.11+) | AI Microservice (`apps/ai-service`) |
| Scikit-Learn & Pandas | Klasifikasi transaksi & pemrosesan CSV |
| Google Gemini API | Smart CSV Column Mapper & Financial Summary |

---

## Getting Started

### 1. Prerequisites

Pastikan sudah menginstal:

- Node.js (LTS)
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
git clone https://github.com/Ariffadillahh/CrunchyGreen.git
cd CrunchyGreen
```

### 3. Install Dependencies

```bash
pnpm install
```

Untuk **`apps/ai-service`**, buat virtual environment Python dan install dependensi:

```powershell
cd apps/ai-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cd ../..
```

### 4. Environment Configuration

Buat file `.env` pada masing-masing aplikasi berdasarkan konfigurasi berikut.

**`apps/api/.env`**

```env
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:3000

DATABASE_URL=
DIRECT_URL=
REDIS_URL=

JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
```

**`apps/web/.env`**

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

**`apps/ai-service/.env`** (lihat `apps/ai-service/.env.example`)

```env
AI_SERVICE_API_KEY=change-me-in-production
LLM_PROVIDER=mock
LLM_API_KEY=
LLM_MODEL_NAME=gemini-2.5-flash
MODEL_PATH=models/categorizer_model.joblib
DATASET_PATH=dataset/Dummy_Dataset_Crunchy_Green_Asah2026.xlsx
```

Isi credentials sesuai konfigurasi Supabase, Upstash, JWT, dan API key LLM (Gemini) yang digunakan.

### 5. Database Setup

Generate Prisma Client:

```bash
pnpm --filter api db:generate
```

Jika migration sudah tersedia di repository, jalankan:

```bash
pnpm --filter api db:deploy
```

### 6. Run Development Server

```bash
pnpm dev
```

Frontend, backend, dan AI service akan berjalan secara bersamaan melalui Turborepo.

### Local Development URLs

| Application | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:5000 |
| Backend Health Check | http://localhost:5000/health |
| AI Service | http://localhost:7860 |
| AI Service Health Check | http://localhost:7860/health |
| AI Service Docs (Swagger) | http://localhost:7860/docs |

---

## Project Structure

```text
CrunchyGreen/
├── apps/
│   ├── web/                # Next.js frontend
│   ├── api/                # Express.js backend
│   │   ├── prisma/         # Prisma schema & migrations
│   │   └── src/
│   │       ├── config/
│   │       ├── controllers/
│   │       ├── middlewares/
│   │       ├── routes/
│   │       ├── services/
│   │       ├── utils/
│   │       └── app.ts
│   └── ai-service/         # Python FastAPI AI microservice
│       ├── app/            # FastAPI app, config, preprocessing, services
│       ├── dataset/        # Dataset referensi Excel
│       ├── dokumen/        # Dokumen arsitektur & kontrak API
│       ├── experiments/    # Notebook training (Colab-ready)
│       ├── models/         # Model terlatih (.joblib)
│       ├── task/           # Task breakdown pengembangan
│       └── tests/          # Unit & integration tests (pytest)
│
├── packages/               # Shared packages
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
└── turbo.json
```

---

## AI Auto-Categorizer — Model Comparison & Evaluation

Evaluasi model klasifikasi teks lokal pada `apps/ai-service/experiments/model_comparison.ipynb` menggunakan gabungan dataset `Transaksi_Harian` (120 baris) dan `Sample_Catatan_AE` (10 baris) dari `Dummy_Dataset_Crunchy_Green_Asah2026.xlsx` (total **130 baris**, 9 kategori transaksi), diproses dengan `clean_text()`, dan dibagi **80% Train (104 baris) / 20% Test (26 baris)** (`stratify=y`, `random_state=42`).

| Model | Pipeline | Accuracy | Macro F1-Score | Inference Time (ms) — 26 Test Samples | Inference Time (ms/sample) | Status |
|---|---|---|---|---|---|---|
| Baseline | `TfidfVectorizer()` + `MultinomialNB()` | 0.5769 (57.69%) | 0.5098 | 0.3731 ms | 0.0144 ms | - |
| Kandidat Utama | `TfidfVectorizer()` + `LinearSVC(random_state=42)` | **1.0000 (100.00%)** | **1.0000** | **0.3699 ms** | **0.0142 ms** | Terpilih (`models/categorizer_model.joblib`) |

### Alasan Pemilihan Model

- **Performa unggul di seluruh kategori (termasuk kelas minoritas):** `LinearSVC` mencapai Accuracy **1.0000** dan Macro F1-Score **1.0000**, jauh mengungguli `MultinomialNB` (Accuracy **0.5769**, Macro F1 **0.5098**) yang gagal memprediksi kelas dengan jumlah sampel sedikit maupun fitur yang berdekatan (`Marketing & Iklan`, `Operasional Toko`, dan `Penjualan WhatsApp` bernilai F1 `0.00` pada `MultinomialNB`).
- **Cocok untuk fitur TF-IDF berdimensi tinggi pada teks pendek:** Catatan kasir berbentuk teks pendek dan sparse; SVM linear mampu mencari hyperplane pemisah antar kategori secara lebih efektif dibanding asumsi independensi bersyarat pada Naive Bayes yang sensitif terhadap ketidakseimbangan frekuensi kelas.
- **Latensi sangat rendah:** Waktu inferensi `LinearSVC` tetap sub-milidetik (`0.3699 ms` untuk 26 sampel uji atau `~0.0142 ms` per transaksi), sehingga cepat untuk melayani endpoint FastAPI lokal tanpa bergantung pada kuota API eksternal.

---

## Available Commands

| Command | Description |
|---|---|
| `pnpm dev` | Menjalankan seluruh aplikasi |
| `pnpm build` | Build seluruh aplikasi |
| `pnpm lint` | Menjalankan linting |
| `pnpm check-types` | Memeriksa TypeScript |
| `pnpm --filter api db:generate` | Generate Prisma Client |
| `pnpm --filter api db:migrate -- --name <name>` | Membuat migration baru |
| `pnpm --filter api db:deploy` | Menjalankan migration |
| `pnpm --filter api db:studio` | Membuka Prisma Studio |
| `pnpm --filter @crunchygreen/ai-service test` | Menjalankan pytest AI service |

---

## Security Notes

- Jangan commit file `.env`.
- Jangan membagikan credentials database, Redis, dan JWT.
- Pastikan environment variables sudah dikonfigurasi sebelum menjalankan aplikasi.

---

**Happy Coding!**
