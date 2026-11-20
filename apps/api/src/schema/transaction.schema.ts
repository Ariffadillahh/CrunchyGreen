import Joi from "joi";
import {
  PaymentMethod,
  PaymentStatus,
  RefundMethod,
  RefundStatus,
  TransactionStatus,
} from "../generated/prisma/enums.js";

const paymentMethods = Object.values(PaymentMethod);
const refundMethods = Object.values(RefundMethod);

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
  startDate?: string;
  endDate?: string;
  createdById?: string;
}

export interface GetSalesReportQueryDTO {
  branchId?: string;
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
