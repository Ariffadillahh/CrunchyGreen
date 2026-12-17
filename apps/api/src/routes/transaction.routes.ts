import { Router } from "express";
import { BranchRole, OrganizationRole } from "@crunchygreen/database";
import * as TransactionController from "../controllers/transaction.controller.js";
import {
  authenticate,
  requireBranchRole,
  requireOrgRole,
} from "../middlewares/authMiddleware.js";
import { validate } from "../middlewares/validationMiddleware.js";
import {
  addPaymentSchema,
  bulkCreateTransactionsSchema,
  cancelTransactionSchema,
  createDiscountSchema,
  createRefundSchema,
  createSalesChannelSchema,
  createTaxSchema,
  createTransactionSchema,
  createVoucherSchema,
  updateDiscountSchema,
  updatePaymentStatusSchema,
  updateRefundStatusSchema,
  updateSalesChannelSchema,
  updateTaxSchema,
  updateVoucherSchema,
  validateVoucherSchema,
} from "../schema/transaction.schema.js";

const transactionRouter = Router();

transactionRouter.get(
  "/pos-options",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  TransactionController.getPosOptions,
);

transactionRouter.post(
  "/vouchers/validate",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  validate(validateVoucherSchema),
  TransactionController.validateVoucher,
);

transactionRouter.get(
  "/promotions",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  TransactionController.getPromotions,
);

transactionRouter.post(
  "/discounts",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  validate(createDiscountSchema),
  TransactionController.createDiscount,
);

transactionRouter.patch(
  "/discounts/:discountId",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  validate(updateDiscountSchema),
  TransactionController.updateDiscount,
);

transactionRouter.delete(
  "/discounts/:discountId",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  TransactionController.deleteDiscount,
);

transactionRouter.post(
  "/taxes",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  validate(createTaxSchema),
  TransactionController.createTax,
);

transactionRouter.patch(
  "/taxes/:taxId",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  validate(updateTaxSchema),
  TransactionController.updateTax,
);

transactionRouter.delete(
  "/taxes/:taxId",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  TransactionController.deleteTax,
);

transactionRouter.post(
  "/vouchers",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  validate(createVoucherSchema),
  TransactionController.createVoucher,
);

transactionRouter.patch(
  "/vouchers/:voucherId",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  validate(updateVoucherSchema),
  TransactionController.updateVoucher,
);

transactionRouter.delete(
  "/vouchers/:voucherId",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  TransactionController.deleteVoucher,
);

transactionRouter.post(
  "/channels",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  validate(createSalesChannelSchema),
  TransactionController.createSalesChannel,
);

transactionRouter.patch(
  "/channels/:channelId",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  validate(updateSalesChannelSchema),
  TransactionController.updateSalesChannel,
);

transactionRouter.delete(
  "/channels/:channelId",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  TransactionController.deleteSalesChannel,
);

transactionRouter.get(
  "/report",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  TransactionController.getSalesReport,
);

transactionRouter.get(
  "/refunds",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  TransactionController.getRefunds,
);

transactionRouter.patch(
  "/refunds/:refundId",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER),
  validate(updateRefundStatusSchema),
  TransactionController.updateRefundStatus,
);

transactionRouter.get(
  "/",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  TransactionController.getTransactions,
);

transactionRouter.post(
  "/",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  validate(createTransactionSchema),
  TransactionController.createTransaction,
);

transactionRouter.get(
  "/:id",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  TransactionController.getTransactionDetail,
);

transactionRouter.get(
  "/:id/receipt",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  TransactionController.getTransactionReceipt,
);

transactionRouter.post(
  "/:id/payments",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  validate(addPaymentSchema),
  TransactionController.addPayment,
);

transactionRouter.patch(
  "/:id/payments/:paymentId",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  validate(updatePaymentStatusSchema),
  TransactionController.updatePaymentStatus,
);

transactionRouter.post(
  "/:id/cancel",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  validate(cancelTransactionSchema),
  TransactionController.cancelTransaction,
);

transactionRouter.post(
  "/:id/refunds",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  validate(createRefundSchema),
  TransactionController.createRefund,
);

transactionRouter.post(
  "/bulk",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  validate(bulkCreateTransactionsSchema),
  TransactionController.bulkCreateTransactions,
);

export default transactionRouter;
