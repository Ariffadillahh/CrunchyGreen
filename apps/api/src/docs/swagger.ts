import type { Application, Request, Response } from "express";
import swaggerUi from "swagger-ui-express";
import { swaggerComponents } from "./components.js";
import { authPaths } from "./paths/auth.paths.js";
import { branchPaths } from "./paths/branch.paths.js";
import { categoryPaths } from "./paths/category.paths.js";
import { productPaths } from "./paths/product.paths.js";
import { transactionPaths } from "./paths/transaction.paths.js";
import { notificationPaths } from "./paths/notification.paths.js";
import { aiPaths } from "./paths/ai.paths.js";

const port = process.env.PORT || 5002;

const withV1Prefix = (paths: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(paths).map(([path, definition]) => [
      path.startsWith("/api/") && !path.startsWith("/api/v1/")
        ? path.replace(/^\/api\//, "/api/v1/")
        : path,
      definition,
    ]),
  );

export const swaggerSpec = {
  openapi: "3.0.3",
  info: {
    title: "CrunchyGreen API Documentation",
    version: "1.0.0",
    description:
      "Dokumentasi REST API untuk backend `apps/api` CrunchyGreen dengan konvensi endpoint `/api/v1/...` (POS, Inventori Multi-Cabang, Transaksi, Promosi, Notifikasi Real-time, dan Integrasi AI).",
  },
  servers: [
    {
      url: `http://localhost:${port}`,
      description: "Local Development Server",
    },
    {
      url: "/",
      description: "Current Host",
    },
  ],
  tags: [
    { name: "Health", description: "Status server & koneksi Redis" },
    {
      name: "Auth",
      description: "Autentikasi, sesi, profil, dan manajemen anggota",
    },
    { name: "Branches", description: "Manajemen cabang organisasi" },
    { name: "Categories", description: "Manajemen kategori produk" },
    {
      name: "Products",
      description: "Manajemen produk, harga cabang, stok, dan transfer stok",
    },
    {
      name: "Transactions",
      description: "POS checkout, pembayaran, pembatalan, refund, dan laporan",
    },
    { name: "Promotions", description: "Manajemen diskon, pajak, dan voucher" },
    {
      name: "Notifications",
      description: "Notifikasi stok cabang & SSE real-time stream",
    },
    {
      name: "AI",
      description:
        "Kategorisasi transaksi, impor CSV/XLSX, dan ringkasan keuangan AI",
    },
  ],
  components: swaggerComponents,
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Cek kesehatan server API",
        responses: {
          200: {
            description: "Server berjalan normal",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: { type: "string", example: "OK" },
                    message: {
                      type: "string",
                      example: "Server Express berjalan lancar",
                    },
                    redisStatus: { type: "string", example: "ready" },
                    timestamp: { type: "string", format: "date-time" },
                  },
                },
              },
            },
          },
        },
      },
    },
    ...withV1Prefix({
      ...authPaths,
      ...branchPaths,
      ...categoryPaths,
      ...productPaths,
      ...transactionPaths,
      ...notificationPaths,
      ...aiPaths,
    }),
  },
} as const;

export const setupSwagger = (app: Application): void => {
  app.get("/api-docs.json", (_req: Request, res: Response) => {
    res.setHeader("Content-Type", "application/json");
    res.status(200).json(swaggerSpec);
  });

  app.use(
    "/api-docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      customSiteTitle: "CrunchyGreen API Docs",
      swaggerOptions: {
        persistAuthorization: true,
        docExpansion: "list",
        filter: true,
      },
    }),
  );
};
