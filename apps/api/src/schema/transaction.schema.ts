import Joi from "joi";
import {
  DiscountType,
  PaymentMethod,
  PaymentStatus,
  RefundMethod,
  RefundStatus,
  TransactionStatus,
} from "@crunchygreen/database";

const paymentMethods = Object.values(PaymentMethod);
const refundMethods = Object.values(RefundMethod);
const discountTypes = Object.values(DiscountType);

export interface TransactionItemInputDTO {
  productId: string;
  quantity: number;
}

export interface TransactionPaymentInputDTO {
  method: PaymentMethod;
  amount: number;
  reference?: string | null;
  status?: "PENDING" | "SUCCESS";
}

export interface CreateTransactionDTO {
  branchId?: string;
  items: TransactionItemInputDTO[];
  salesChannelId: string;
  discountId?: string | null;
  taxId?: string | null;
  voucherCode?: string | null;
  notes?: string | null;
  payments?: TransactionPaymentInputDTO[];
}

export interface AddPaymentDTO {
  method: PaymentMethod;
  amount: number;
  reference?: string | null;
  status?: "PENDING" | "SUCCESS" | "FAILED";
}

export interface UpdatePaymentStatusDTO {
  status: "PENDING" | "SUCCESS" | "FAILED";
  reference?: string | null;
}

export interface CancelTransactionDTO {
  reason?: string | null;
  restoreStock?: boolean;
}

export interface CreateRefundDTO {
  amount: number;
  method: RefundMethod;
  reason?: string | null;
  autoComplete?: boolean;
}

export interface UpdateRefundStatusDTO {
  status: "APPROVED" | "REJECTED" | "COMPLETED";
  reason?: string | null;
}

export interface ValidateVoucherDTO {
  code: string;
  subtotal: number;
}

export interface GetTransactionsQueryDTO {
  page?: string;
  limit?: string;
  search?: string;
  status?: TransactionStatus;
  branchId?: string;
  paymentMethod?: PaymentMethod;
  salesChannelId?: string;
  startDate?: string;
  endDate?: string;
  createdById?: string;
}

export interface GetRefundsQueryDTO {
  page?: string;
  limit?: string;
  search?: string;
  status?: RefundStatus;
  method?: RefundMethod;
  branchId?: string;
  startDate?: string;
  endDate?: string;
}

export interface GetSalesReportQueryDTO {
  branchId?: string;
  salesChannelId?: string;
  startDate?: string;
  endDate?: string;
}

export const createTransactionSchema = Joi.object({
  branchId: Joi.string().uuid().optional(),
  items: Joi.array()
    .items(
      Joi.object({
        productId: Joi.string().uuid().required().messages({
          "string.guid": "Format productId tidak valid",
          "any.required": "productId wajib diisi",
        }),
        quantity: Joi.number().integer().min(1).max(10000).required().messages({
          "number.min": "Jumlah item minimal 1",
          "any.required": "Jumlah item wajib diisi",
        }),
      }),
    )
    .min(1)
    .required()
    .messages({
      "array.min": "Minimal harus ada 1 item dalam transaksi",
      "any.required": "Daftar item wajib diisi",
    }),
  salesChannelId: Joi.string().uuid().required().messages({
    "string.guid": "Format salesChannelId tidak valid",
    "string.empty": "Channel penjualan wajib dipilih",
    "any.required": "Channel penjualan wajib dipilih",
  }),
  discountId: Joi.string().uuid().allow(null, "").optional(),
  taxId: Joi.string().uuid().allow(null, "").optional(),
  voucherCode: Joi.string().trim().max(100).allow(null, "").optional(),
  notes: Joi.string().trim().max(1000).allow(null, "").optional(),
  payments: Joi.array()
    .items(
      Joi.object({
        method: Joi.string()
          .valid(...paymentMethods)
          .required()
          .messages({
            "any.only": `Metode pembayaran harus salah satu dari: ${paymentMethods.join(", ")}`,
          }),
        amount: Joi.number().positive().required().messages({
          "number.positive": "Nominal pembayaran harus lebih dari 0",
        }),
        reference: Joi.string().trim().max(255).allow(null, "").optional(),
        status: Joi.string().valid("PENDING", "SUCCESS").optional(),
      }),
    )
    .optional(),
});

export const addPaymentSchema = Joi.object({
  method: Joi.string()
    .valid(...paymentMethods)
    .required()
    .messages({
      "any.only": `Metode pembayaran harus salah satu dari: ${paymentMethods.join(", ")}`,
    }),
  amount: Joi.number().positive().required().messages({
    "number.positive": "Nominal pembayaran harus lebih dari 0",
  }),
  reference: Joi.string().trim().max(255).allow(null, "").optional(),
  status: Joi.string()
    .valid(PaymentStatus.PENDING, PaymentStatus.SUCCESS, PaymentStatus.FAILED)
    .optional(),
});

export const updatePaymentStatusSchema = Joi.object({
  status: Joi.string()
    .valid(PaymentStatus.PENDING, PaymentStatus.SUCCESS, PaymentStatus.FAILED)
    .required(),
  reference: Joi.string().trim().max(255).allow(null, "").optional(),
});

export const cancelTransactionSchema = Joi.object({
  reason: Joi.string().trim().max(500).allow(null, "").optional(),
  restoreStock: Joi.boolean().optional(),
});

export const createRefundSchema = Joi.object({
  amount: Joi.number().positive().required().messages({
    "number.positive": "Nominal refund harus lebih dari 0",
    "any.required": "Nominal refund wajib diisi",
  }),
  method: Joi.string()
    .valid(...refundMethods)
    .required()
    .messages({
      "any.only": `Metode refund harus salah satu dari: ${refundMethods.join(", ")}`,
    }),
  reason: Joi.string().trim().max(500).allow(null, "").optional(),
  autoComplete: Joi.boolean().optional(),
});

export const updateRefundStatusSchema = Joi.object({
  status: Joi.string()
    .valid(RefundStatus.APPROVED, RefundStatus.REJECTED, RefundStatus.COMPLETED)
    .required(),
  reason: Joi.string().trim().max(500).allow(null, "").optional(),
});

export const validateVoucherSchema = Joi.object({
  code: Joi.string().trim().min(1).max(100).required().messages({
    "string.empty": "Kode voucher wajib diisi",
  }),
  subtotal: Joi.number().min(0).required(),
});

export interface CreateDiscountDTO {
  name: string;
  type: DiscountType;
  value: number;
  isActive?: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
}

export interface UpdateDiscountDTO {
  name?: string;
  type?: DiscountType;
  value?: number;
  isActive?: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
}

export interface CreateTaxDTO {
  name: string;
  rate: number;
  isActive?: boolean;
}

export interface UpdateTaxDTO {
  name?: string;
  rate?: number;
  isActive?: boolean;
}

export interface CreateVoucherDTO {
  code: string;
  name?: string | null;
  type: DiscountType;
  value: number;
  minimumPurchase?: number | null;
  maxDiscountAmount?: number | null;
  usageLimit?: number | null;
  isActive?: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
}

export interface UpdateVoucherDTO {
  code?: string;
  name?: string | null;
  type?: DiscountType;
  value?: number;
  minimumPurchase?: number | null;
  maxDiscountAmount?: number | null;
  usageLimit?: number | null;
  isActive?: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
}

export const createDiscountSchema = Joi.object({
  name: Joi.string().trim().min(1).max(120).required(),
  type: Joi.string()
    .valid(...discountTypes)
    .required(),
  value: Joi.number().positive().required(),
  isActive: Joi.boolean().optional(),
  startsAt: Joi.date().iso().allow(null, "").optional(),
  endsAt: Joi.date().iso().allow(null, "").optional(),
});

export const updateDiscountSchema = Joi.object({
  name: Joi.string().trim().min(1).max(120).optional(),
  type: Joi.string()
    .valid(...discountTypes)
    .optional(),
  value: Joi.number().positive().optional(),
  isActive: Joi.boolean().optional(),
  startsAt: Joi.date().iso().allow(null, "").optional(),
  endsAt: Joi.date().iso().allow(null, "").optional(),
});

export const createTaxSchema = Joi.object({
  name: Joi.string().trim().min(1).max(100).required(),
  rate: Joi.number().min(0).max(100).required(),
  isActive: Joi.boolean().optional(),
});

export const updateTaxSchema = Joi.object({
  name: Joi.string().trim().min(1).max(100).optional(),
  rate: Joi.number().min(0).max(100).optional(),
  isActive: Joi.boolean().optional(),
});

export const createVoucherSchema = Joi.object({
  code: Joi.string().trim().min(2).max(50).required(),
  name: Joi.string().trim().max(120).allow(null, "").optional(),
  type: Joi.string()
    .valid(...discountTypes)
    .required(),
  value: Joi.number().positive().required(),
  minimumPurchase: Joi.number().min(0).allow(null).optional(),
  maxDiscountAmount: Joi.number().min(0).allow(null).optional(),
  usageLimit: Joi.number().integer().min(1).allow(null).optional(),
  isActive: Joi.boolean().optional(),
  startsAt: Joi.date().iso().allow(null, "").optional(),
  endsAt: Joi.date().iso().allow(null, "").optional(),
});

export const updateVoucherSchema = Joi.object({
  code: Joi.string().trim().min(2).max(50).optional(),
  name: Joi.string().trim().max(120).allow(null, "").optional(),
  type: Joi.string()
    .valid(...discountTypes)
    .optional(),
  value: Joi.number().positive().optional(),
  minimumPurchase: Joi.number().min(0).allow(null).optional(),
  maxDiscountAmount: Joi.number().min(0).allow(null).optional(),
  usageLimit: Joi.number().integer().min(1).allow(null).optional(),
  isActive: Joi.boolean().optional(),
  startsAt: Joi.date().iso().allow(null, "").optional(),
  endsAt: Joi.date().iso().allow(null, "").optional(),
});

export interface CreateSalesChannelDTO {
  name: string;
  code: string;
  isActive?: boolean;
}

export interface UpdateSalesChannelDTO {
  name?: string;
  code?: string;
  isActive?: boolean;
}

export const createSalesChannelSchema = Joi.object({
  name: Joi.string().trim().min(1).max(100).required().messages({
    "string.empty": "Nama channel wajib diisi",
    "any.required": "Nama channel wajib diisi",
  }),
  code: Joi.string()
    .trim()
    .min(2)
    .max(50)
    .pattern(/^[A-Za-z0-9_-]+$/)
    .required()
    .messages({
      "string.empty": "Kode channel wajib diisi",
      "string.pattern.base":
        "Kode channel hanya boleh berisi huruf, angka, underscore, atau strip",
      "any.required": "Kode channel wajib diisi",
    }),
  isActive: Joi.boolean().optional(),
});

export const updateSalesChannelSchema = Joi.object({
  name: Joi.string().trim().min(1).max(100).optional(),
  code: Joi.string()
    .trim()
    .min(2)
    .max(50)
    .pattern(/^[A-Za-z0-9_-]+$/)
    .optional()
    .messages({
      "string.pattern.base":
        "Kode channel hanya boleh berisi huruf, angka, underscore, atau strip",
    }),
  isActive: Joi.boolean().optional(),
});

export interface BulkTransactionItemInput {
  productId: string;
  quantity: number;
}

export interface BulkTransactionPaymentInput {
  method: PaymentMethod;
  amount: number;
  status?: PaymentStatus;
  reference?: string | null;
}

export interface BulkTransactionEntryDTO {
  date?: string | null;
  channel?: string | null;
  items: BulkTransactionItemInput[];
  salesChannelId?: string | null;
  salesChannelCode?: string | null;
  discountId?: string | null;
  taxId?: string | null;
  voucherCode?: string | null;
  notes?: string | null;
  payments?: BulkTransactionPaymentInput[];
}

export interface BulkCreateTransactionsDTO {
  branchId: string;
  transactions: BulkTransactionEntryDTO[];
}

export const bulkCreateTransactionsSchema =
  Joi.object<BulkCreateTransactionsDTO>({
    branchId: Joi.string().trim().min(1).required().messages({
      "string.empty": "Cabang wajib dipilih",
      "any.required": "Cabang wajib dipilih",
    }),
    transactions: Joi.array()
      .min(1)
      .max(200)
      .items(
        Joi.object<BulkTransactionEntryDTO>({
          date: Joi.string().trim().optional().allow("", null),
          channel: Joi.string()
            .trim()
            .uppercase()
            .max(50)
            .optional()
            .allow("", null),
          items: Joi.array()
            .min(1)
            .items(
              Joi.object<BulkTransactionItemInput>({
                productId: Joi.string().trim().min(1).required(),
                quantity: Joi.number().integer().min(1).required(),
              }),
            )
            .required(),
          salesChannelId: Joi.string().uuid().optional().allow("", null),
          salesChannelCode: Joi.string().trim().max(50).optional().allow("", null),
          discountId: Joi.string().trim().optional().allow("", null),
          taxId: Joi.string().trim().optional().allow("", null),
          voucherCode: Joi.string().trim().optional().allow("", null),
          notes: Joi.string().trim().max(500).optional().allow("", null),
          payments: Joi.array()
            .items(
              Joi.object<BulkTransactionPaymentInput>({
                method: Joi.string()
                  .valid(...Object.values(PaymentMethod))
                  .required(),
                amount: Joi.number().min(0).required(),
                status: Joi.string()
                  .valid(...Object.values(PaymentStatus))
                  .optional(),
                reference: Joi.string().trim().optional().allow("", null),
              }),
            )
            .optional(),
        }),
      )
      .required()
      .messages({
        "array.min": "Minimal harus ada 1 transaksi untuk disimpan",
        "array.max": "Maksimal 200 transaksi dalam sekali proses bulk",
      }),
  });
