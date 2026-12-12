export const aiPaths = {
  "/api/ai/categorize": {
    post: {
      tags: ["AI"],
      summary: "Kategorisasi teks transaksi dengan AI",
      description:
        "Mengurai teks bebas menjadi item produk, metode pembayaran, channel, nominal, serta peringatan stok.",
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["branchId", "text"],
              properties: {
                branchId: { type: "string", format: "uuid" },
                text: {
                  type: "string",
                  example: "Jual 2 Green Tea Latte via QRIS",
                },
              },
            },
          },
        },
      },
      responses: {
        200: {
          description: "Berhasil mengkategorikan transaksi",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  message: { type: "string" },
                  data: { type: "object" },
                },
              },
            },
          },
        },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        422: {
          description: "Validasi input gagal",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AiErrorResponse" },
            },
          },
        },
      },
    },
  },
  "/api/ai/import-csv": {
    post: {
      tags: ["AI"],
      summary: "Impor dan parse laporan CSV/XLSX dengan AI",
      description:
        "Mengunggah file `.csv` atau `.xlsx` (maksimal 10MB) pada field `file` untuk dipetakan menjadi draft transaksi.",
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          "multipart/form-data": {
            schema: {
              type: "object",
              required: ["file", "branchId"],
              properties: {
                file: {
                  type: "string",
                  format: "binary",
                  description: "File laporan .csv atau .xlsx (maks 10MB)",
                },
                branchId: { type: "string", format: "uuid" },
                channel: {
                  type: "string",
                  enum: ["OFFLINE", "SHOPEE", "GRAB", "WHATSAPP"],
                },
              },
            },
          },
        },
      },
      responses: {
        200: {
          description: "Berhasil memproses baris transaksi dari file",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  message: { type: "string" },
                  data: { type: "object" },
                },
              },
            },
          },
        },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        422: {
          description: "Validasi input gagal",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AiErrorResponse" },
            },
          },
        },
      },
    },
  },
  "/api/ai/financial-summary": {
    post: {
      tags: ["AI"],
      summary: "Generate ringkasan keuangan eksekutif AI",
      description: "Hanya dapat diakses oleh `OWNER` atau `ADMIN` organisasi.",
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["month", "year"],
              properties: {
                month: { type: "integer", minimum: 1, maximum: 12, example: 12 },
                year: { type: "integer", minimum: 2020, maximum: 2100, example: 2026 },
              },
            },
          },
        },
      },
      responses: {
        200: {
          description: "Ringkasan keuangan eksekutif berhasil dibuat",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  message: { type: "string" },
                  data: { type: "object" },
                },
              },
            },
          },
        },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
        422: {
          description: "Validasi input gagal",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AiErrorResponse" },
            },
          },
        },
      },
    },
  },
} as const;
