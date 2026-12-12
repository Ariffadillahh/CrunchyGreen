export const notificationPaths = {
  "/api/notifications": {
    get: {
      tags: ["Notifications"],
      summary: "Daftar notifikasi stok cabang",
      description:
        "Membutuhkan role `BRANCH_MANAGER` yang terdaftar pada cabang terkait.",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "query",
          name: "branchId",
          schema: { type: "string", format: "uuid" },
          description: "Opsional; default menggunakan cabang aktif user",
        },
      ],
      responses: {
        200: {
          description: "Daftar notifikasi berhasil diambil",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  status: { type: "string", example: "success" },
                  data: {
                    type: "array",
                    items: { type: "object" },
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
  },
  "/api/notifications/{productId}/read": {
    patch: {
      tags: ["Notifications"],
      summary: "Tandai satu notifikasi stok sebagai dibaca",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "productId",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
        {
          in: "query",
          name: "branchId",
          schema: { type: "string", format: "uuid" },
        },
      ],
      responses: {
        200: {
          description: "Notifikasi ditandai sudah dibaca",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  status: { type: "string", example: "success" },
                  message: { type: "string", example: "Notifikasi ditandai sudah dibaca" },
                },
              },
            },
          },
        },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
  "/api/notifications/read-all": {
    patch: {
      tags: ["Notifications"],
      summary: "Tandai semua notifikasi stok sebagai dibaca",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "query",
          name: "branchId",
          schema: { type: "string", format: "uuid" },
        },
      ],
      responses: {
        200: {
          description: "Semua notifikasi ditandai sudah dibaca",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  status: { type: "string", example: "success" },
                  message: {
                    type: "string",
                    example: "Semua notifikasi ditandai sudah dibaca",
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
  },
  "/api/notifications/stream": {
    get: {
      tags: ["Notifications"],
      summary: "Stream notifikasi real-time (SSE)",
      description:
        "Server-Sent Events (`text/event-stream`) yang mengirim pembaruan notifikasi cabang secara real-time dari Redis Pub/Sub.",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "query",
          name: "branchId",
          schema: { type: "string", format: "uuid" },
        },
      ],
      responses: {
        200: {
          description: "SSE event stream terbuka",
          content: {
            "text/event-stream": {
              schema: { type: "string" },
            },
          },
        },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
} as const;
