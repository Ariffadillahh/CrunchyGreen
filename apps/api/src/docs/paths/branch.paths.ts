export const branchPaths = {
  "/api/branches": {
    get: {
      tags: ["Branches"],
      summary: "Daftar cabang organisasi",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "query",
          name: "includeInactive",
          schema: { type: "boolean", default: true },
          description: "Set `false` untuk hanya menampilkan cabang aktif",
        },
      ],
      responses: {
        200: {
          description: "Daftar cabang berhasil diambil",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: {
                    type: "array",
                    items: { $ref: "#/components/schemas/Branch" },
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
      tags: ["Branches"],
      summary: "Buat cabang baru",
      description: "Hanya dapat diakses oleh `OWNER` atau `ADMIN` organisasi.",
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["name", "code"],
              properties: {
                name: { type: "string", minLength: 2, maxLength: 120, example: "Cabang Bandung" },
                code: { type: "string", minLength: 2, maxLength: 30, example: "BDG-01" },
                address: { type: "string", maxLength: 500, nullable: true, example: "Jl. Braga No. 12" },
                phone: { type: "string", maxLength: 30, nullable: true, example: "0221234567" },
                isActive: { type: "boolean", default: true },
              },
            },
          },
        },
      },
      responses: {
        201: {
          description: "Cabang berhasil dibuat",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/Branch" },
                },
              },
            },
          },
        },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
        409: { description: "Kode cabang sudah digunakan" },
      },
    },
  },
  "/api/branches/{id}": {
    get: {
      tags: ["Branches"],
      summary: "Detail cabang berdasarkan ID",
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
          description: "Detail cabang berhasil diambil",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/Branch" },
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
      tags: ["Branches"],
      summary: "Perbarui data cabang",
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
              properties: {
                name: { type: "string", minLength: 2, maxLength: 120 },
                code: { type: "string", minLength: 2, maxLength: 30 },
                address: { type: "string", maxLength: 500, nullable: true },
                phone: { type: "string", maxLength: 30, nullable: true },
                isActive: { type: "boolean" },
              },
            },
          },
        },
      },
      responses: {
        200: {
          description: "Cabang berhasil diperbarui",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/Branch" },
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
      tags: ["Branches"],
      summary: "Hapus cabang",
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
          description: "Cabang berhasil dihapus",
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
