# 🥗 CrunchyGreen

Aplikasi Point of Sale (POS) berbasis web dengan arsitektur monorepo menggunakan Next.js, Express.js, Prisma, PostgreSQL (Supabase), dan Redis (Upstash).

## 🛠️ Tech Stack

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

---

# 🚀 Getting Started

Ikuti langkah-langkah berikut untuk menjalankan project CrunchyGreen di lingkungan lokal.

## 1. Prerequisites

Pastikan perangkat sudah memiliki beberapa tools berikut:

- Node.js
- Git
- Visual Studio Code (opsional)

### 1.1. Cek Node.js

Buka terminal (CMD, PowerShell, Git Bash, atau terminal VS Code), kemudian jalankan:

```bash
node -v
```

Pastikan Node.js sudah terpasang. Disarankan menggunakan Node.js versi LTS yang kompatibel dengan Next.js.

### 1.2. Cek npm

```bash
npm -v
```

npm biasanya sudah terpasang bersama Node.js.

### 1.3. Cek Git

```bash
git --version
```

Jika Git belum terpasang, download melalui:

https://git-scm.com/downloads

---

## 2. Install pnpm

CrunchyGreen menggunakan pnpm sebagai package manager.

Jika Node.js sudah terpasang, aktifkan Corepack:

```bash
corepack enable
```

Kemudian aktifkan pnpm:

```bash
corepack prepare pnpm@latest --activate
```

Periksa instalasi:

```bash
pnpm -v
```

Jika perintah Corepack tidak tersedia, alternatifnya:

```bash
npm install -g pnpm
```

Kemudian periksa kembali:

```bash
pnpm -v
```

---

## 3. Clone Repository

Clone repository CrunchyGreen:

```bash
git clone <REPOSITORY_URL>
```

Masuk ke direktori project:

```bash
cd CrunchyGreen
```

Ganti `<REPOSITORY_URL>` dengan URL repository GitHub CrunchyGreen.

---

## 4. Install Dependencies

Pastikan terminal berada di root folder project, kemudian jalankan:

```bash
pnpm install
```

Perintah ini akan menginstal seluruh dependencies yang dibutuhkan oleh workspace, termasuk frontend dan backend.

---

## 5. Environment Configuration

Sebelum menjalankan aplikasi, buat file environment untuk masing-masing aplikasi.

### 5.1. Backend Environment

Buat file:

`apps/api/.env`

Isi dengan konfigurasi berikut:

```env
# Application
NODE_ENV=development
PORT=5000

# Frontend URL
FRONTEND_URL=http://localhost:3000

# Supabase PostgreSQL
DATABASE_URL="postgresql://USER:PASSWORD@HOST:6543/postgres?pgbouncer=true&sslmode=require"
DIRECT_URL="postgresql://USER:PASSWORD@HOST:5432/postgres?sslmode=require"

# Upstash Redis
REDIS_URL="rediss://default:PASSWORD@HOST:6379"

# JWT
JWT_ACCESS_SECRET="YOUR_ACCESS_SECRET"
JWT_REFRESH_SECRET="YOUR_REFRESH_SECRET"
```

Sesuaikan konfigurasi database dan Redis dengan credentials dari masing-masing dashboard.

**Catatan:**
- `DATABASE_URL` digunakan untuk koneksi database aplikasi.
- `DIRECT_URL` digunakan Prisma untuk migration.
- `REDIS_URL` digunakan untuk koneksi Upstash Redis.
- JWT secrets harus menggunakan secret yang kuat dan berbeda.
- Jangan membagikan file `.env` atau mengunggahnya ke GitHub.

### 5.2. Frontend Environment

Buat file:

`apps/web/.env`

Isi dengan:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

Sesuaikan URL API jika konfigurasi backend berubah.

---

## 6. Database Setup (Prisma)

CrunchyGreen menggunakan Prisma ORM dengan Supabase PostgreSQL.

Pastikan konfigurasi database sudah benar sebelum menjalankan migration.

### 6.1. Generate Prisma Client

Dari root project:

```bash
pnpm --filter api db:generate
```

### 6.2. Jalankan Database Migration

Jika database belum memiliki tabel:

```bash
pnpm --filter api db:migrate -- --name init
```

Jika migration sudah tersedia di repository dan database merupakan environment baru:

```bash
pnpm --filter api db:deploy
```

### 6.3. Prisma Studio (Optional)

Untuk melihat dan mengelola data database melalui interface:

```bash
pnpm --filter api db:studio
```

---

## 7. Run Development Server

Setelah seluruh konfigurasi selesai, jalankan aplikasi dari root project:

```bash
pnpm dev
```

Turborepo akan menjalankan frontend dan backend secara bersamaan.

### Local Development URLs

| Application | URL |
|---|---|
| Frontend (Next.js) | http://localhost:3000 |
| Backend (Express.js) | http://localhost:5000 |
| API Health Check | http://localhost:5000/health |

Jika berhasil, frontend dan backend akan berjalan bersamaan melalui terminal Turborepo.

---

## 8. Available Commands

Jalankan perintah berikut dari root project.

### General Commands

| Command | Description |
|---|---|
| `pnpm dev` | Menjalankan frontend dan backend |
| `pnpm build` | Build seluruh aplikasi |
| `pnpm lint` | Menjalankan linting |
| `pnpm check-types` | Memeriksa TypeScript |

### Backend Commands

| Command | Description |
|---|---|
| `pnpm --filter api dev` | Menjalankan backend |
| `pnpm --filter api build` | Build backend |
| `pnpm --filter api db:generate` | Generate Prisma Client |
| `pnpm --filter api db:migrate -- --name nama_migration` | Membuat migration |
| `pnpm --filter api db:deploy` | Menjalankan migration yang tersedia |
| `pnpm --filter api db:studio` | Membuka Prisma Studio |
| `pnpm --filter api db:status` | Memeriksa status migration |

### Frontend Commands

| Command | Description |
|---|---|
| `pnpm --filter web dev` | Menjalankan frontend |
| `pnpm --filter web build` | Build frontend |

---

## 📁 Project Structure

```text
CrunchyGreen/
├── apps/
│   ├── web/                # Next.js frontend
│   └── api/                # Express.js backend
│       ├── prisma/         # Prisma schema & migrations
│       └── src/
│           ├── config/
│           ├── controllers/
│           ├── middlewares/
│           ├── routes/
│           ├── services/
│           ├── utils/
│           └── app.ts
│
├── packages/               # Shared packages
├── node_modules/
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
└── turbo.json
```

---

## ⚠️ Troubleshooting

### pnpm command not found

Aktifkan kembali Corepack:

```bash
corepack enable
corepack prepare pnpm@latest --activate
```

### Prisma Client not generated

Jalankan:

```bash
pnpm --filter api db:generate
```

### Database connection error

Periksa kembali:
- `DATABASE_URL`
- `DIRECT_URL`
- Password database Supabase
- Koneksi internet
- Konfigurasi SSL

### Redis connection error

Periksa kembali `REDIS_URL` pada `apps/api/.env` dan pastikan database Upstash aktif.

### Port already in use

Pastikan port `3000` dan `5000` tidak sedang digunakan aplikasi lain.

---

## 🔐 Security Notes

- Jangan commit file `.env`.
- Jangan membagikan credentials database dan Redis.
- Jangan menyimpan JWT secret di repository.
- Gunakan environment variables untuk seluruh konfigurasi sensitif.
- Gunakan konfigurasi production yang berbeda dari development.

---

## 👨‍💻 Development

Kontribusi dan pengembangan project dilakukan melalui repository GitHub CrunchyGreen.

**Happy Coding! 🚀**
