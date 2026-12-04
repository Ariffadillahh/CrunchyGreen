# CrunchyGreen

Aplikasi Point of Sale (POS) multi-cabang berbasis web dengan arsitektur monorepo menggunakan Next.js, Express.js, BullMQ Worker, Prisma, PostgreSQL (Supabase), dan Redis (Upstash).

## 🛠️ Tech Stack

| Technology | Description |
|---|---|
| Next.js | Frontend framework (App Router) |
| React | UI library |
| Express.js | Backend REST API & SSE realtime stream |
| BullMQ | Background job queue untuk email notifikasi |
| TypeScript | Programming language |
| pnpm | Package manager |
| Turborepo | Monorepo build system |
| Prisma ORM | Shared database ORM (`@crunchygreen/database`) |
| Supabase PostgreSQL | Relational database |
| Upstash Redis | Caching, session/cooldown state, Pub/Sub & queue (`@crunchygreen/redis`) |
| Cloudinary | Media & product image storage |

---

## 🚀 Getting Started

### 1. Prerequisites

Pastikan sudah menginstal:

- Node.js (LTS v20+)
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
git clone [https://github.com/Ariffadillahh/CrunchyGreen.git](https://github.com/Ariffadillahh/CrunchyGreen.git)
cd CrunchyGreen

```

### 3. Install Dependencies

```bash
pnpm install

```

### 4. Environment Configuration

Buat file `.env` pada **root monorepo** dan **masing-masing aplikasi** sesuai konfigurasi berikut:

#### Root Monorepo (`.env`)

Digunakan bersama oleh shared packages (`@crunchygreen/database` & `@crunchygreen/redis`), `api`, dan `worker`.

```env
DATABASE_URL=""
DIRECT_URL=""

REDIS_URL=""

```

#### Backend API (`apps/api/.env`)

```env
NODE_ENV=development
PORT=5000

FRONTEND_URL="http://localhost:3000"

JWT_ACCESS_SECRET="=="
JWT_REFRESH_SECRET="="
JWT_ACCESS_EXPIRES_IN=1h
JWT_REFRESH_EXPIRES_IN=7d

CLOUDINARY_CLOUD_NAME=""
CLOUDINARY_API_KEY=""
CLOUDINARY_API_SECRET=""

```

#### Background Worker (`apps/worker/.env`)

```env
FRONTEND_URL=http://localhost:3000

SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=
SMTP_PASS=
SMTP_FROM="Crunchy Green"

```

#### Frontend Web (`apps/web/.env`)

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_STORAGE_URL=http://localhost:5000/storage

```

> **Catatan:** Pastikan seluruh file `.env` sudah disimpan sebelum menjalankan perintah database maupun development server.

### 5. Database Setup

Generate Prisma Client pada shared package `@crunchygreen/database`:

```bash
pnpm --filter @crunchygreen/database db:generate

```

Jika migration sudah tersedia di repository, jalankan:

```bash
pnpm --filter @crunchygreen/database db:deploy

```

### 6. Run Development Server

```bash
pnpm dev

```

Frontend (`web`), Backend API (`api`), Background Worker (`worker`), dan shared packages akan berjalan bersamaan melalui Turborepo.

### Local Development URLs

| Application | URL |
| --- | --- |
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:5000/api |
| Health Check | http://localhost:5000/health |

---

## 📁 Project Structure

```text
CrunchyGreen/
├── apps/
│   ├── web/                        # Next.js frontend
│   ├── api/                        # Express.js REST API & SSE stream
│   │   └── src/
│   │       ├── config/
│   │       ├── controllers/
│   │       ├── lib/
│   │       ├── middlewares/
│   │       ├── queues/
│   │       ├── repositories/
│   │       ├── routes/
│   │       ├── schema/
│   │       ├── services/
│   │       ├── utils/
│   │       └── app.ts
│   └── worker/                     # BullMQ background worker (email notifications)
│       └── src/
│           ├── lib/
│           ├── workers/
│           └── index.ts
│
├── packages/
│   ├── database/                   # Shared Prisma schema & client (@crunchygreen/database)
│   │   └── prisma/
│   └── redis/                      # Shared Redis & BullMQ connection (@crunchygreen/redis)
│
├── .env                            # Shared database & Redis credentials
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
└── turbo.json

```

---

## 📌 Available Commands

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

---

## 🔐 Security Notes

* Jangan commit file `.env` di root maupun di dalam folder `apps/*`.
* Jangan membagikan credentials database, Redis, SMTP, Cloudinary, maupun secret JWT.
* Pastikan seluruh environment variables sudah dikonfigurasi dengan benar sebelum menjalankan aplikasi.

---

**Happy Coding! 🚀**

```

```
