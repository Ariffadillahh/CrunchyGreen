export const transactionPaths = {
  "/api/transactions/pos-options": {
    get: {
      tags: ["Transactions"],
      summary: "Opsi POS aktif (diskon, pajak, metode pembayaran)",
      security: [{ BearerAuth: [] }],
      responses: {
        200: { description: "Opsi POS berhasil diambil" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
  "/api/transactions/vouchers/validate": {
    post: {
      tags: ["Transactions"],
      summary: "Validasi kode voucher terhadap subtotal",
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["code", "subtotal"],
              properties: {
                code: { type: "string", example: "HEMAT20" },
                subtotal: { type: "number", minimum: 0, example: 75000 },
              },
            },
          },
        },
      },
      responses: {
        200: { description: "Voucher valid beserta estimasi potongan" },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        404: { $ref: "#/components/responses/NotFoundError" },
      },
    },
  },
  "/api/transactions/promotions": {
    get: {
      tags: ["Promotions"],
      summary: "Daftar semua diskon, pajak, dan voucher organisasi",
      description: "Hanya dapat diakses oleh `OWNER` atau `ADMIN`.",
      security: [{ BearerAuth: [] }],
      responses: {
        200: { description: "Data promosi berhasil diambil" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
  "/api/transactions/discounts": {
    post: {
      tags: ["Promotions"],
      summary: "Buat diskon baru",
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["name", "type", "value"],
              properties: {
                name: { type: "string", maxLength: 120, example: "Promo Weekend" },
                type: { $ref: "#/components/schemas/DiscountType" },
                value: { type: "number", exclusiveMinimum: 0, example: 15 },
                isActive: { type: "boolean", default: true },
                startsAt: { type: "string", format: "date-time", nullable: true },
                endsAt: { type: "string", format: "date-time", nullable: true },
              },
            },
          },
        },
      },
      responses: {
        201: {
          description: "Diskon berhasil dibuat",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/Discount" },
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
  "/api/transactions/discounts/{discountId}": {
    patch: {
      tags: ["Promotions"],
      summary: "Perbarui diskon",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "discountId",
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
                name: { type: "string", maxLength: 120 },
                type: { $ref: "#/components/schemas/DiscountType" },
                value: { type: "number", exclusiveMinimum: 0 },
                isActive: { type: "boolean" },
                startsAt: { type: "string", format: "date-time", nullable: true },
                endsAt: { type: "string", format: "date-time", nullable: true },
              },
            },
          },
        },
      },
      responses: {
        200: { description: "Diskon berhasil diperbarui" },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
        404: { $ref: "#/components/responses/NotFoundError" },
      },
    },
    delete: {
      tags: ["Promotions"],
      summary: "Hapus diskon",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "discountId",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      responses: {
        200: {
          description: "Diskon berhasil dihapus",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/SuccessMessageResponse" },
            },
          },
        },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
  "/api/transactions/taxes": {
    post: {
      tags: ["Promotions"],
      summary: "Buat pajak baru",
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["name", "rate"],
              properties: {
                name: { type: "string", maxLength: 100, example: "PPN 11%" },
                rate: { type: "number", minimum: 0, maximum: 100, example: 11 },
                isActive: { type: "boolean", default: true },
              },
            },
          },
        },
      },
      responses: {
        201: {
          description: "Pajak berhasil dibuat",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/Tax" },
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
  "/api/transactions/taxes/{taxId}": {
    patch: {
      tags: ["Promotions"],
      summary: "Perbarui pajak",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "taxId",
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
                name: { type: "string", maxLength: 100 },
                rate: { type: "number", minimum: 0, maximum: 100 },
                isActive: { type: "boolean" },
              },
            },
          },
        },
      },
      responses: {
        200: { description: "Pajak berhasil diperbarui" },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
    delete: {
      tags: ["Promotions"],
      summary: "Hapus pajak",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "taxId",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      responses: {
        200: {
          description: "Pajak berhasil dihapus",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/SuccessMessageResponse" },
            },
          },
        },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
  "/api/transactions/vouchers": {
    post: {
      tags: ["Promotions"],
      summary: "Buat voucher baru",
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["code", "type", "value"],
              properties: {
                code: { type: "string", minLength: 2, maxLength: 50, example: "HEMAT20" },
                name: { type: "string", maxLength: 120, nullable: true },
                type: { $ref: "#/components/schemas/DiscountType" },
                value: { type: "number", exclusiveMinimum: 0, example: 20 },
                minimumPurchase: { type: "number", minimum: 0, nullable: true },
                maxDiscountAmount: { type: "number", minimum: 0, nullable: true },
                usageLimit: { type: "integer", minimum: 1, nullable: true },
                isActive: { type: "boolean", default: true },
                startsAt: { type: "string", format: "date-time", nullable: true },
                endsAt: { type: "string", format: "date-time", nullable: true },
              },
            },
          },
        },
      },
      responses: {
        201: {
          description: "Voucher berhasil dibuat",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/Voucher" },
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
  "/api/transactions/vouchers/{voucherId}": {
    patch: {
      tags: ["Promotions"],
      summary: "Perbarui voucher",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "voucherId",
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
                code: { type: "string", minLength: 2, maxLength: 50 },
                name: { type: "string", maxLength: 120, nullable: true },
                type: { $ref: "#/components/schemas/DiscountType" },
                value: { type: "number", exclusiveMinimum: 0 },
                minimumPurchase: { type: "number", minimum: 0, nullable: true },
                maxDiscountAmount: { type: "number", minimum: 0, nullable: true },
                usageLimit: { type: "integer", minimum: 1, nullable: true },
                isActive: { type: "boolean" },
                startsAt: { type: "string", format: "date-time", nullable: true },
                endsAt: { type: "string", format: "date-time", nullable: true },
              },
            },
          },
        },
      },
      responses: {
        200: { description: "Voucher berhasil diperbarui" },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
    delete: {
      tags: ["Promotions"],
      summary: "Hapus voucher",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "voucherId",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      responses: {
        200: {
          description: "Voucher berhasil dihapus",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/SuccessMessageResponse" },
            },
          },
        },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
  "/api/transactions/report": {
    get: {
      tags: ["Transactions"],
      summary: "Laporan penjualan",
      security: [{ BearerAuth: [] }],
      parameters: [
        { in: "query", name: "branchId", schema: { type: "string", format: "uuid" } },
        { in: "query", name: "startDate", schema: { type: "string", format: "date-time" } },
        { in: "query", name: "endDate", schema: { type: "string", format: "date-time" } },
      ],
      responses: {
        200: { description: "Ringkasan laporan penjualan berhasil diambil" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
  "/api/transactions/refunds/{refundId}": {
    patch: {
      tags: ["Transactions"],
      summary: "Perbarui status refund",
      description: "Membutuhkan role `BRANCH_MANAGER` (atau `OWNER`/`ADMIN`).",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "refundId",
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
                status: {
                  type: "string",
                  enum: ["APPROVED", "REJECTED", "COMPLETED"],
                },
                reason: { type: "string", maxLength: 500, nullable: true },
              },
            },
          },
        },
      },
      responses: {
        200: { description: "Status refund berhasil diperbarui" },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
  "/api/transactions": {
    get: {
      tags: ["Transactions"],
      summary: "Daftar transaksi (page pagination)",
      security: [{ BearerAuth: [] }],
      parameters: [
        { in: "query", name: "page", schema: { type: "integer", minimum: 1, default: 1 } },
        { in: "query", name: "limit", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
        { in: "query", name: "search", schema: { type: "string" } },
        {
          in: "query",
          name: "status",
          schema: { $ref: "#/components/schemas/TransactionStatus" },
        },
        { in: "query", name: "branchId", schema: { type: "string", format: "uuid" } },
        {
          in: "query",
          name: "paymentMethod",
          schema: { $ref: "#/components/schemas/PaymentMethod" },
        },
        { in: "query", name: "startDate", schema: { type: "string", format: "date-time" } },
        { in: "query", name: "endDate", schema: { type: "string", format: "date-time" } },
        { in: "query", name: "createdById", schema: { type: "string", format: "uuid" } },
      ],
      responses: {
        200: {
          description: "Daftar transaksi berhasil diambil",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: {
                    type: "array",
                    items: { $ref: "#/components/schemas/Transaction" },
                  },
                  meta: {
                    type: "object",
                    properties: {
                      total: { type: "integer" },
                      page: { type: "integer" },
                      limit: { type: "integer" },
                      totalPages: { type: "integer" },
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
      tags: ["Transactions"],
      summary: "Buat transaksi POS baru",
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["items"],
              properties: {
                branchId: { type: "string", format: "uuid" },
                items: {
                  type: "array",
                  minItems: 1,
                  items: {
                    type: "object",
                    required: ["productId", "quantity"],
                    properties: {
                      productId: { type: "string", format: "uuid" },
                      quantity: { type: "integer", minimum: 1, maximum: 10000 },
                    },
                  },
                },
                discountId: { type: "string", format: "uuid", nullable: true },
                taxId: { type: "string", format: "uuid", nullable: true },
                voucherCode: { type: "string", maxLength: 100, nullable: true },
                notes: { type: "string", maxLength: 1000, nullable: true },
                payments: {
                  type: "array",
                  items: {
                    type: "object",
                    required: ["method", "amount"],
                    properties: {
                      method: { $ref: "#/components/schemas/PaymentMethod" },
                      amount: { type: "number", exclusiveMinimum: 0 },
                      reference: { type: "string", maxLength: 255, nullable: true },
                      status: { type: "string", enum: ["PENDING", "SUCCESS"] },
                    },
                  },
                },
              },
            },
          },
        },
      },
      responses: {
        201: {
          description: "Transaksi berhasil dibuat",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/Transaction" },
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
  "/api/transactions/bulk": {
    post: {
      tags: ["Transactions"],
      summary: "Buat banyak transaksi sekaligus (bulk, maks 200)",
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["branchId", "transactions"],
              properties: {
                branchId: { type: "string", format: "uuid" },
                transactions: {
                  type: "array",
                  minItems: 1,
                  maxItems: 200,
                  items: {
                    type: "object",
                    required: ["items"],
                    properties: {
                      date: { type: "string", nullable: true },
                      channel: { type: "string", maxLength: 50, nullable: true },
                      salesChannelId: { type: "string", format: "uuid", nullable: true },
                      salesChannelCode: { type: "string", maxLength: 50, nullable: true },
                      items: {
                        type: "array",
                        minItems: 1,
                        items: {
                          type: "object",
                          required: ["productId", "quantity"],
                          properties: {
                            productId: { type: "string" },
                            quantity: { type: "integer", minimum: 1 },
                          },
                        },
                      },
                      discountId: { type: "string", nullable: true },
                      taxId: { type: "string", nullable: true },
                      voucherCode: { type: "string", nullable: true },
                      notes: { type: "string", maxLength: 500, nullable: true },
                      payments: {
                        type: "array",
                        items: {
                          type: "object",
                          required: ["method", "amount"],
                          properties: {
                            method: { $ref: "#/components/schemas/PaymentMethod" },
                            amount: { type: "number", minimum: 0 },
                            status: { $ref: "#/components/schemas/PaymentStatus" },
                            reference: { type: "string", nullable: true },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      responses: {
        201: { description: "Bulk transaksi berhasil dibuat" },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
  "/api/transactions/{id}": {
    get: {
      tags: ["Transactions"],
      summary: "Detail transaksi berdasarkan ID",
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
          description: "Detail transaksi berhasil diambil",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/Transaction" },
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
  "/api/transactions/{id}/receipt": {
    get: {
      tags: ["Transactions"],
      summary: "Data struk transaksi",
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
        200: { description: "Data struk transaksi berhasil diambil" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        404: { $ref: "#/components/responses/NotFoundError" },
      },
    },
  },
  "/api/transactions/{id}/payments": {
    post: {
      tags: ["Transactions"],
      summary: "Tambah pembayaran pada transaksi",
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
              required: ["method", "amount"],
              properties: {
                method: { $ref: "#/components/schemas/PaymentMethod" },
                amount: { type: "number", exclusiveMinimum: 0 },
                reference: { type: "string", maxLength: 255, nullable: true },
                status: {
                  type: "string",
                  enum: ["PENDING", "SUCCESS", "FAILED"],
                },
              },
            },
          },
        },
      },
      responses: {
        201: { description: "Pembayaran berhasil ditambahkan" },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        404: { $ref: "#/components/responses/NotFoundError" },
      },
    },
  },
  "/api/transactions/{id}/payments/{paymentId}": {
    patch: {
      tags: ["Transactions"],
      summary: "Perbarui status pembayaran transaksi",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "id",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
        {
          in: "path",
          name: "paymentId",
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
                status: {
                  type: "string",
                  enum: ["PENDING", "SUCCESS", "FAILED"],
                },
                reference: { type: "string", maxLength: 255, nullable: true },
              },
            },
          },
        },
      },
      responses: {
        200: { description: "Status pembayaran berhasil diperbarui" },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        404: { $ref: "#/components/responses/NotFoundError" },
      },
    },
  },
  "/api/transactions/{id}/cancel": {
    post: {
      tags: ["Transactions"],
      summary: "Batalkan transaksi",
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
        required: false,
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                reason: { type: "string", maxLength: 500, nullable: true },
                restoreStock: { type: "boolean", default: true },
              },
            },
          },
        },
      },
      responses: {
        200: { description: "Transaksi berhasil dibatalkan" },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        404: { $ref: "#/components/responses/NotFoundError" },
      },
    },
  },
  "/api/transactions/{id}/refunds": {
    post: {
      tags: ["Transactions"],
      summary: "Ajukan/proses refund transaksi",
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
              required: ["amount", "method"],
              properties: {
                amount: { type: "number", exclusiveMinimum: 0 },
                method: { $ref: "#/components/schemas/RefundMethod" },
                reason: { type: "string", maxLength: 500, nullable: true },
                autoComplete: { type: "boolean", default: false },
              },
            },
          },
        },
      },
      responses: {
        201: { description: "Refund berhasil dibuat" },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        404: { $ref: "#/components/responses/NotFoundError" },
      },
    },
  },
} as const;
