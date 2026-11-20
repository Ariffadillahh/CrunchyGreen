import { Router } from "express";
import * as TransactionController from "../controllers/transaction.controller.js";
import { authenticate } from "../middlewares/authMiddleware.js";
import { validate } from "../middlewares/validationMiddleware.js";
import {
  addPaymentSchema,
  cancelTransactionSchema,
  createRefundSchema,
  createTransactionSchema,
  updatePaymentStatusSchema,
  updateRefundStatusSchema,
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

transactionRouter.get(
  "/",
  authenticate,
  TransactionController.getTransactions,
);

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

export default transactionRouter;
