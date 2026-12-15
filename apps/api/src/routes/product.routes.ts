import { Router } from "express";
import { BranchRole, OrganizationRole } from "@crunchygreen/database";
import * as ProductController from "../controllers/product.controller.js";
import { validate } from "../middlewares/validationMiddleware.js";
import {
  authenticate,
  requireOrgRole,
  requireBranchRole,
} from "../middlewares/authMiddleware.js";
import {
  createProductSchema,
  updateProductSchema,
  updateProductStatusSchema,
  upsertBranchProductSchema,
  bulkBranchPricingSchema,
  updateBranchStockSchema,
  createStockTransferSchema,
} from "../schema/product.schema.js";
import { uploadImageOnly } from "../middlewares/uploadMiddleware.js";

const productRouter = Router();

productRouter.get(
  "/",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  ProductController.getProducts,
);

productRouter.get(
  "/stock-transfers",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER),
  ProductController.getStockTransfers,
);

productRouter.post(
  "/stock-transfers",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER),
  validate(createStockTransferSchema),
  ProductController.createStockTransfer,
);

productRouter.get(
  "/:identifier",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  ProductController.getProductDetail,
);

productRouter.post(
  "/bulk",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  uploadImageOnly.any(),
  ProductController.createProductsBulk,
);

productRouter.post(
  "/",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  uploadImageOnly.single("image"),
  validate(createProductSchema),
  ProductController.createProduct,
);

productRouter.patch(
  "/:id",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  uploadImageOnly.single("image"),
  validate(updateProductSchema),
  ProductController.updateProduct,
);

productRouter.patch(
  "/:id/image",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  uploadImageOnly.single("image"),
  ProductController.updateProductImage,
);

productRouter.delete(
  "/:id/image",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  ProductController.deleteProductImage,
);

productRouter.patch(
  "/:id/status",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  validate(updateProductStatusSchema),
  ProductController.updateProductStatus,
);

// Route "me" diletakkan SEBELUM ":branchId" agar tidak bentrok dengan requireBranchRole
productRouter.put(
  "/branches/me/products/:productId",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER),
  validate(upsertBranchProductSchema),
  ProductController.setBranchProductPricing,
);

productRouter.put(
  "/branches/:branchId/products/:productId",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER),
  validate(upsertBranchProductSchema),
  ProductController.setBranchProductPricing,
);

productRouter.patch(
  "/branches/me/products/:productId/stock",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER),
  validate(updateBranchStockSchema),
  ProductController.updateBranchProductStock,
);

productRouter.patch(
  "/branches/:branchId/products/:productId/stock",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER),
  validate(updateBranchStockSchema),
  ProductController.updateBranchProductStock,
);

productRouter.put(
  "/:productId/branch-pricing",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  validate(bulkBranchPricingSchema),
  ProductController.bulkSetBranchPricing,
);

productRouter.delete(
  "/:id",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  ProductController.deleteProduct,
);

export default productRouter;
