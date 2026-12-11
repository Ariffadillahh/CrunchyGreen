import { Router } from "express";
import * as TransactionController from "../controllers/transaction.controller.js";
import { authenticate } from "../middlewares/authMiddleware.js";
import { validate } from "../middlewares/validationMiddleware.js";
import {
  addPaymentSchema,
  bulkCreateTransactionsSchema,
  cancelTransactionSchema,
  createDiscountSchema,
  createRefundSchema,
  createTaxSchema,
  createTransactionSchema,
  createVoucherSchema,
  updateDiscountSchema,
  updatePaymentStatusSchema,
  updateRefundStatusSchema,
  updateTaxSchema,
  updateVoucherSchema,
  validateVoucherSchema,
} from "../schema/transaction.schema.js";

const transactionRouter = Router();

transactionRouter.get(
  "/pos-options",
  authenticate,
  TransactionController.getPosOptions,
);

transactionRouter.post(
  "/vouchers/validate",
  authenticate,
  validate(validateVoucherSchema),
  TransactionController.validateVoucher,
);

transactionRouter.get(
  "/promotions",
  authenticate,
  TransactionController.getPromotions,
);

transactionRouter.post(
  "/discounts",
  authenticate,
  validate(createDiscountSchema),
  TransactionController.createDiscount,
);

transactionRouter.patch(
  "/discounts/:discountId",
  authenticate,
  validate(updateDiscountSchema),
  TransactionController.updateDiscount,
);

transactionRouter.delete(
  "/discounts/:discountId",
  authenticate,
  TransactionController.deleteDiscount,
);

transactionRouter.post(
  "/taxes",
  authenticate,
  validate(createTaxSchema),
  TransactionController.createTax,
);

transactionRouter.patch(
  "/taxes/:taxId",
  authenticate,
  validate(updateTaxSchema),
  TransactionController.updateTax,
);

transactionRouter.delete(
  "/taxes/:taxId",
  authenticate,
  TransactionController.deleteTax,
);

transactionRouter.post(
  "/vouchers",
  authenticate,
  validate(createVoucherSchema),
  TransactionController.createVoucher,
);

transactionRouter.patch(
  "/vouchers/:voucherId",
  authenticate,
  validate(updateVoucherSchema),
  TransactionController.updateVoucher,
);

transactionRouter.delete(
  "/vouchers/:voucherId",
  authenticate,
  TransactionController.deleteVoucher,
);

transactionRouter.get(
  "/report",
  authenticate,
  TransactionController.getSalesReport,
);

transactionRouter.patch(
  "/refunds/:refundId",
  authenticate,
  validate(updateRefundStatusSchema),
  TransactionController.updateRefundStatus,
);

transactionRouter.get("/", authenticate, TransactionController.getTransactions);

transactionRouter.post(
  "/",
  authenticate,
  validate(createTransactionSchema),
  TransactionController.createTransaction,
);

transactionRouter.get(
  "/:id",
  authenticate,
  TransactionController.getTransactionDetail,
);

transactionRouter.get(
  "/:id/receipt",
  authenticate,
  TransactionController.getTransactionReceipt,
);

transactionRouter.post(
  "/:id/payments",
  authenticate,
  validate(addPaymentSchema),
  TransactionController.addPayment,
);

transactionRouter.patch(
  "/:id/payments/:paymentId",
  authenticate,
  validate(updatePaymentStatusSchema),
  TransactionController.updatePaymentStatus,
);

transactionRouter.post(
  "/:id/cancel",
  authenticate,
  validate(cancelTransactionSchema),
  TransactionController.cancelTransaction,
);

transactionRouter.post(
  "/:id/refunds",
  authenticate,
  validate(createRefundSchema),
  TransactionController.createRefund,
);

transactionRouter.post(
  "/bulk",
  authenticate,
  validate(bulkCreateTransactionsSchema),
  TransactionController.bulkCreateTransactions,
);

export default transactionRouter;
