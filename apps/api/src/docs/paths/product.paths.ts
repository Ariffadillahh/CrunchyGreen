export const productPaths = {
  "/api/products": {
    get: {
      tags: ["Products"],
      summary: "Daftar produk (cursor pagination)",
      security: [{ BearerAuth: [] }],
      parameters: [
        { in: "query", name: "cursor", schema: { type: "string" } },
        { in: "query", name: "limit", schema: { type: "integer", default: 12 } },
        { in: "query", name: "search", schema: { type: "string" } },
        { in: "query", name: "categoryId", schema: { type: "string", format: "uuid" } },
        {
          in: "query",
          name: "status",
          schema: { $ref: "#/components/schemas/ProductStatus" },
        },
        { in: "query", name: "branchId", schema: { type: "string", format: "uuid" } },
      ],
      responses: {
        200: {
          description: "Daftar produk berhasil diambil",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: {
                    type: "array",
                    items: { $ref: "#/components/schemas/Product" },
                  },
                  meta: {
                    type: "object",
                    properties: {
                      total: { type: "integer" },
                      limit: { type: "integer" },
                      nextCursor: { type: "string", nullable: true },
                      hasNextPage: { type: "boolean" },
                    },
                  },
                },
              },
            },
          },
        },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
    post: {
      tags: ["Products"],
      summary: "Buat produk baru",
      description:
        "Hanya dapat diakses oleh `OWNER` atau `ADMIN`. Mendukung unggah gambar opsional pada field `image` (JPG, PNG, WEBP maks 5MB). Pada `multipart/form-data`, `branchPrices` dapat dikirim sebagai string JSON array.",
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          "multipart/form-data": {
            schema: {
              type: "object",
              required: ["name"],
              properties: {
                name: { type: "string", minLength: 2, maxLength: 150 },
                sku: { type: "string", maxLength: 50 },
                barcode: { type: "string", maxLength: 50 },
                categoryId: { type: "string", format: "uuid" },
                description: { type: "string", maxLength: 1000 },
                status: {
                  $ref: "#/components/schemas/ProductStatus",
                  default: "ACTIVE",
                },
                branchPrices: {
                  type: "string",
                  description: "JSON string dari array BranchPriceInput",
                  example:
                    '[{"branchId":"00000000-0000-0000-0000-000000000000","price":25000,"stock":20,"isAvailable":true}]',
                },
                image: { type: "string", format: "binary" },
              },
            },
          },
          "application/json": {
            schema: {
              type: "object",
              required: ["name"],
              properties: {
                name: { type: "string", minLength: 2, maxLength: 150 },
                sku: { type: "string", maxLength: 50, nullable: true },
                barcode: { type: "string", maxLength: 50, nullable: true },
                categoryId: { type: "string", format: "uuid", nullable: true },
                description: { type: "string", maxLength: 1000, nullable: true },
                status: {
                  $ref: "#/components/schemas/ProductStatus",
                  default: "ACTIVE",
                },
                branchPrices: {
                  type: "array",
                  items: { $ref: "#/components/schemas/BranchPriceInput" },
                },
              },
            },
          },
        },
      },
      responses: {
        201: {
          description: "Produk berhasil dibuat",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/Product" },
                },
              },
            },
          },
        },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
        409: { description: "SKU atau barcode sudah digunakan" },
      },
    },
  },
  "/api/products/stock-transfers": {
    get: {
      tags: ["Products"],
      summary: "Riwayat transfer stok antar cabang",
      security: [{ BearerAuth: [] }],
      responses: {
        200: {
          description: "Daftar transfer stok berhasil diambil",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: {
                    type: "array",
                    items: { $ref: "#/components/schemas/StockTransfer" },
                  },
                },
              },
            },
          },
        },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
    post: {
      tags: ["Products"],
      summary: "Transfer stok produk antar cabang",
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["fromBranchId", "toBranchId", "productId", "quantity"],
              properties: {
                fromBranchId: { type: "string", format: "uuid" },
                toBranchId: { type: "string", format: "uuid" },
                productId: { type: "string", format: "uuid" },
                quantity: { type: "integer", minimum: 1, example: 10 },
                notes: { type: "string", maxLength: 500, nullable: true },
              },
            },
          },
        },
      },
      responses: {
        201: {
          description: "Transfer stok berhasil dibuat",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/StockTransfer" },
                },
              },
            },
          },
        },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
  "/api/products/{identifier}": {
    get: {
      tags: ["Products"],
      summary: "Detail produk berdasarkan ID, SKU, atau Barcode",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "identifier",
          required: true,
          schema: { type: "string" },
          description: "UUID produk, SKU, atau Barcode",
        },
      ],
      responses: {
        200: {
          description: "Detail produk berhasil diambil",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/Product" },
                },
              },
            },
          },
        },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
        404: { $ref: "#/components/responses/NotFoundError" },
      },
    },
  },
  "/api/products/{id}": {
    patch: {
      tags: ["Products"],
      summary: "Perbarui data produk",
      description: "Hanya dapat diakses oleh `OWNER` atau `ADMIN`.",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "id",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      requestBody: {
        required: true,
        content: {
          "multipart/form-data": {
            schema: {
              type: "object",
              properties: {
                name: { type: "string", minLength: 2, maxLength: 150 },
                sku: { type: "string", maxLength: 50 },
                barcode: { type: "string", maxLength: 50 },
                categoryId: { type: "string", format: "uuid" },
                description: { type: "string", maxLength: 1000 },
                status: { $ref: "#/components/schemas/ProductStatus" },
                image: { type: "string", format: "binary" },
              },
            },
          },
          "application/json": {
            schema: {
              type: "object",
              properties: {
                name: { type: "string", minLength: 2, maxLength: 150 },
                sku: { type: "string", maxLength: 50 },
                barcode: { type: "string", maxLength: 50, nullable: true },
                categoryId: { type: "string", format: "uuid", nullable: true },
                description: { type: "string", maxLength: 1000, nullable: true },
                status: { $ref: "#/components/schemas/ProductStatus" },
              },
            },
          },
        },
      },
      responses: {
        200: {
          description: "Produk berhasil diperbarui",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/Product" },
                },
              },
            },
          },
        },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
        404: { $ref: "#/components/responses/NotFoundError" },
      },
    },
    delete: {
      tags: ["Products"],
      summary: "Hapus produk (soft delete)",
      description: "Hanya dapat diakses oleh `OWNER` atau `ADMIN`.",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "id",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      responses: {
        200: {
          description: "Produk berhasil dihapus",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  message: { type: "string", example: "Produk berhasil dihapus" },
                  data: { $ref: "#/components/schemas/Product" },
                },
              },
            },
          },
        },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
        404: { $ref: "#/components/responses/NotFoundError" },
      },
    },
  },
  "/api/products/{id}/image": {
    patch: {
      tags: ["Products"],
      summary: "Unggah atau ganti gambar produk",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "id",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      requestBody: {
        required: true,
        content: {
          "multipart/form-data": {
            schema: {
              type: "object",
              required: ["image"],
              properties: {
                image: { type: "string", format: "binary" },
              },
            },
          },
        },
      },
      responses: {
        200: {
          description: "Gambar produk berhasil diperbarui",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/Product" },
                },
              },
            },
          },
        },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
        404: { $ref: "#/components/responses/NotFoundError" },
      },
    },
    delete: {
      tags: ["Products"],
      summary: "Hapus gambar produk",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "id",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      responses: {
        200: {
          description: "Gambar produk berhasil dihapus",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/Product" },
                },
              },
            },
          },
        },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
        404: { $ref: "#/components/responses/NotFoundError" },
      },
    },
  },
  "/api/products/{id}/status": {
    patch: {
      tags: ["Products"],
      summary: "Ubah status produk (ACTIVE/INACTIVE)",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "id",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["status"],
              properties: {
                status: { $ref: "#/components/schemas/ProductStatus" },
              },
            },
          },
        },
      },
      responses: {
        200: {
          description: "Status produk berhasil diperbarui",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/Product" },
                },
              },
            },
          },
        },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
  "/api/products/branches/me/products/{productId}": {
    put: {
      tags: ["Products"],
      summary: "Atur harga & stok produk untuk cabang aktif user",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "productId",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["price"],
              properties: {
                price: { type: "number", minimum: 0, example: 28000 },
                stock: { type: "integer", minimum: 0, example: 40 },
                isAvailable: { type: "boolean", example: true },
              },
            },
          },
        },
      },
      responses: {
        200: { description: "Harga produk cabang berhasil disimpan" },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
  "/api/products/branches/{branchId}/products/{productId}": {
    put: {
      tags: ["Products"],
      summary: "Atur harga & stok produk pada cabang tertentu",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "branchId",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
        {
          in: "path",
          name: "productId",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["price"],
              properties: {
                price: { type: "number", minimum: 0, example: 28000 },
                stock: { type: "integer", minimum: 0, example: 40 },
                isAvailable: { type: "boolean", example: true },
              },
            },
          },
        },
      },
      responses: {
        200: { description: "Harga produk cabang berhasil disimpan" },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
  "/api/products/branches/me/products/{productId}/stock": {
    patch: {
      tags: ["Products"],
      summary: "Sesuaikan stok produk di cabang aktif user",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "productId",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["quantity"],
              properties: {
                mode: {
                  type: "string",
                  enum: ["SET", "ADD", "SUBTRACT"],
                  default: "SET",
                },
                quantity: { type: "integer", minimum: 0, example: 15 },
              },
            },
          },
        },
      },
      responses: {
        200: { description: "Stok produk berhasil diperbarui" },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
  "/api/products/branches/{branchId}/products/{productId}/stock": {
    patch: {
      tags: ["Products"],
      summary: "Sesuaikan stok produk di cabang tertentu",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "branchId",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
        {
          in: "path",
          name: "productId",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["quantity"],
              properties: {
                mode: {
                  type: "string",
                  enum: ["SET", "ADD", "SUBTRACT"],
                  default: "SET",
                },
                quantity: { type: "integer", minimum: 0, example: 15 },
              },
            },
          },
        },
      },
      responses: {
        200: { description: "Stok produk berhasil diperbarui" },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
  "/api/products/{productId}/branch-pricing": {
    put: {
      tags: ["Products"],
      summary: "Atur harga & stok produk di banyak cabang sekaligus (bulk)",
      description: "Hanya dapat diakses oleh `OWNER` atau `ADMIN`.",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "productId",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["branches"],
              properties: {
                branches: {
                  type: "array",
                  minItems: 1,
                  items: { $ref: "#/components/schemas/BranchPriceInput" },
                },
              },
            },
          },
        },
      },
      responses: {
        200: { description: "Bulk pricing cabang berhasil diperbarui" },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
} as const;
