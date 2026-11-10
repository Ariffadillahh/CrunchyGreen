# CrunchyGreen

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

## 🚀 Getting Started

### 1. Prerequisites

Pastikan sudah menginstal:

- Node.js (LTS)
- Git
- pnpm

Cek instalasi:

```bash
node -v
git --version
pnpm -v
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

Isi credentials sesuai konfigurasi Supabase, Upstash, dan JWT yang digunakan.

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

Frontend dan backend akan berjalan secara bersamaan melalui Turborepo.

### Local Development URLs

| Application | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:5000 |
| Health Check | http://localhost:5000/health |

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
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
└── turbo.json
```

---

## 📌 Available Commands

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

---

## 🔐 Security Notes

- Jangan commit file `.env`.
- Jangan membagikan credentials database, Redis, dan JWT.
- Pastikan environment variables sudah dikonfigurasi sebelum menjalankan aplikasi.

---

**Happy Coding! 🚀**
