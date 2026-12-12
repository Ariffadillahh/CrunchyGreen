export const categoryPaths = {
  "/api/categories": {
    get: {
      tags: ["Categories"],
      summary: "Daftar kategori produk",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "query",
          name: "search",
          schema: { type: "string" },
          description: "Filter nama/deskripsi kategori",
        },
      ],
      responses: {
        200: {
          description: "Daftar kategori berhasil diambil",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: {
                    type: "array",
                    items: { $ref: "#/components/schemas/Category" },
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
      tags: ["Categories"],
      summary: "Buat kategori baru",
      description: "Hanya dapat diakses oleh `OWNER` atau `ADMIN` organisasi.",
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["name"],
              properties: {
                name: { type: "string", minLength: 2, maxLength: 100, example: "Makanan Ringan" },
                description: { type: "string", maxLength: 500, nullable: true },
              },
            },
          },
        },
      },
      responses: {
        201: {
          description: "Kategori berhasil dibuat",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/Category" },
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
  "/api/categories/{id}": {
    get: {
      tags: ["Categories"],
      summary: "Detail kategori berdasarkan ID",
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
          description: "Detail kategori berhasil diambil",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/Category" },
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
    patch: {
      tags: ["Categories"],
      summary: "Perbarui kategori",
      description: "Hanya dapat diakses oleh `OWNER` atau `ADMIN` organisasi.",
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
              minProperties: 1,
              properties: {
                name: { type: "string", minLength: 2, maxLength: 100 },
                description: { type: "string", maxLength: 500, nullable: true },
              },
            },
          },
        },
      },
      responses: {
        200: {
          description: "Kategori berhasil diperbarui",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/Category" },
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
      tags: ["Categories"],
      summary: "Hapus kategori",
      description: "Hanya dapat diakses oleh `OWNER` atau `ADMIN` organisasi.",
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
          description: "Kategori berhasil dihapus",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/SuccessMessageResponse" },
            },
          },
        },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
        404: { $ref: "#/components/responses/NotFoundError" },
      },
    },
  },
} as const;
