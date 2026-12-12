export const swaggerComponents = {
  securitySchemes: {
    BearerAuth: {
      type: "http",
      scheme: "bearer",
      bearerFormat: "JWT",
      description:
        "JWT Access Token diperoleh dari endpoint POST /api/auth/login atau POST /api/auth/refresh-token",
    },
    RefreshCookie: {
      type: "apiKey",
      in: "cookie",
      name: "refreshToken",
      description: "HTTP-only cookie berisi refresh token",
    },
  },
  responses: {
    UnauthorizedError: {
      description: "Token tidak ditemukan, tidak valid, atau kedaluwarsa",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/ErrorResponse" },
          example: {
            status: "error",
            message: "Akses ditolak, token tidak ditemukan",
          },
        },
      },
    },
    ForbiddenError: {
      description: "Pengguna tidak memiliki izin role/cabang/organisasi",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/ErrorResponse" },
          example: {
            status: "error",
            message:
              "Anda tidak memiliki izin untuk mengakses resource organisasi ini",
          },
        },
      },
    },
    NotFoundError: {
      description: "Resource tidak ditemukan",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/ErrorResponse" },
          example: {
            status: "error",
            message: "Data tidak ditemukan",
          },
        },
      },
    },
    ValidationError: {
      description: "Validasi payload atau parameter gagal",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/ErrorResponse" },
          example: {
            status: "error",
            message: "Input tidak valid",
          },
        },
      },
    },
  },
  schemas: {
    ErrorResponse: {
      type: "object",
      properties: {
        status: { type: "string", example: "error" },
        message: { type: "string", example: "Terjadi kesalahan" },
      },
    },
    AiErrorResponse: {
      type: "object",
      properties: {
        success: { type: "boolean", example: false },
        message: { type: "string", example: "Input tidak valid" },
        errors: {
          type: "array",
          items: {
            type: "object",
            properties: {
              field: { type: "string" },
              message: { type: "string" },
            },
          },
        },
      },
    },
    SuccessMessageResponse: {
      type: "object",
      properties: {
        success: { type: "boolean", example: true },
        message: { type: "string", example: "Operasi berhasil" },
      },
    },
    OrganizationRole: {
      type: "string",
      enum: ["OWNER", "ADMIN"],
    },
    BranchRole: {
      type: "string",
      enum: ["BRANCH_MANAGER", "CASHIER"],
    },
    ProductStatus: {
      type: "string",
      enum: ["ACTIVE", "INACTIVE"],
    },
    TransactionStatus: {
      type: "string",
      enum: [
        "PENDING",
        "COMPLETED",
        "CANCELLED",
        "PARTIALLY_REFUNDED",
        "REFUNDED",
      ],
    },
    PaymentMethod: {
      type: "string",
      enum: ["CASH", "QRIS", "TRANSFER"],
    },
    PaymentStatus: {
      type: "string",
      enum: ["PENDING", "SUCCESS", "FAILED", "REFUNDED", "PARTIALLY_REFUNDED"],
    },
    DiscountType: {
      type: "string",
      enum: ["PERCENTAGE", "FIXED_AMOUNT"],
    },
    RefundMethod: {
      type: "string",
      enum: ["CASH", "QRIS", "TRANSFER"],
    },
    RefundStatus: {
      type: "string",
      enum: ["PENDING", "APPROVED", "REJECTED", "COMPLETED"],
    },
    UserSummary: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        name: { type: "string", example: "Budi Santoso" },
        email: { type: "string", format: "email", example: "budi@example.com" },
        isActive: { type: "boolean", example: true },
        organizationRole: {
          $ref: "#/components/schemas/OrganizationRole",
          nullable: true,
        },
        branchRole: {
          $ref: "#/components/schemas/BranchRole",
          nullable: true,
        },
        activeOrganizationId: { type: "string", format: "uuid", nullable: true },
        activeBranchId: { type: "string", format: "uuid", nullable: true },
      },
    },
    Branch: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        organizationId: { type: "string", format: "uuid" },
        name: { type: "string", example: "Cabang Jakarta Selatan" },
        code: { type: "string", example: "JKT-01" },
        address: {
          type: "string",
          nullable: true,
          example: "Jl. Kemang Raya No. 10",
        },
        phone: { type: "string", nullable: true, example: "081234567890" },
        isActive: { type: "boolean", example: true },
        createdAt: { type: "string", format: "date-time" },
        updatedAt: { type: "string", format: "date-time" },
      },
    },
    Category: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        organizationId: { type: "string", format: "uuid" },
        name: { type: "string", example: "Minuman" },
        description: {
          type: "string",
          nullable: true,
          example: "Aneka minuman segar dan kopi",
        },
        createdAt: { type: "string", format: "date-time" },
        updatedAt: { type: "string", format: "date-time" },
      },
    },
    BranchPriceInput: {
      type: "object",
      required: ["branchId", "price"],
      properties: {
        branchId: { type: "string", format: "uuid" },
        price: { type: "number", minimum: 0, example: 25000 },
        stock: { type: "integer", minimum: 0, example: 50 },
        isAvailable: { type: "boolean", example: true },
      },
    },
    Product: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        organizationId: { type: "string", format: "uuid" },
        categoryId: { type: "string", format: "uuid", nullable: true },
        name: { type: "string", example: "Green Tea Latte" },
        sku: { type: "string", example: "GTL-001" },
        barcode: { type: "string", nullable: true, example: "8991234567890" },
        description: {
          type: "string",
          nullable: true,
          example: "Matcha organik dengan susu segar",
        },
        image: {
          type: "string",
          nullable: true,
          example: "https://res.cloudinary.com/demo/image/upload/product.webp",
        },
        status: { $ref: "#/components/schemas/ProductStatus" },
        createdAt: { type: "string", format: "date-time" },
        updatedAt: { type: "string", format: "date-time" },
      },
    },
    StockTransfer: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        organizationId: { type: "string", format: "uuid" },
        fromBranchId: { type: "string", format: "uuid" },
        toBranchId: { type: "string", format: "uuid" },
        productId: { type: "string", format: "uuid" },
        quantity: { type: "integer", example: 10 },
        notes: { type: "string", nullable: true },
        status: { type: "string", enum: ["COMPLETED", "CANCELLED"] },
        createdAt: { type: "string", format: "date-time" },
      },
    },
    Discount: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        name: { type: "string", example: "Diskon Akhir Pekan" },
        type: { $ref: "#/components/schemas/DiscountType" },
        value: { type: "number", example: 10 },
        isActive: { type: "boolean", example: true },
        startsAt: { type: "string", format: "date-time", nullable: true },
        endsAt: { type: "string", format: "date-time", nullable: true },
      },
    },
    Tax: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        name: { type: "string", example: "PPN 11%" },
        rate: { type: "number", minimum: 0, maximum: 100, example: 11 },
        isActive: { type: "boolean", example: true },
      },
    },
    Voucher: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        code: { type: "string", example: "HEMAT20" },
        name: { type: "string", nullable: true, example: "Voucher Hemat 20%" },
        type: { $ref: "#/components/schemas/DiscountType" },
        value: { type: "number", example: 20 },
        minimumPurchase: { type: "number", nullable: true, example: 50000 },
        maxDiscountAmount: { type: "number", nullable: true, example: 25000 },
        usageLimit: { type: "integer", nullable: true, example: 100 },
        isActive: { type: "boolean", example: true },
        startsAt: { type: "string", format: "date-time", nullable: true },
        endsAt: { type: "string", format: "date-time", nullable: true },
      },
    },
    Transaction: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        transactionNumber: { type: "string", example: "TRX-20261212-0001" },
        branchId: { type: "string", format: "uuid" },
        status: { $ref: "#/components/schemas/TransactionStatus" },
        subtotal: { type: "number", example: 50000 },
        discountAmount: { type: "number", example: 5000 },
        taxAmount: { type: "number", example: 4950 },
        totalAmount: { type: "number", example: 49950 },
        notes: { type: "string", nullable: true },
        createdAt: { type: "string", format: "date-time" },
      },
    },
  },
} as const;
