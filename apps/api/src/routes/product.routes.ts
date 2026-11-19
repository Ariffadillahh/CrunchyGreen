import { Router } from "express";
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

productRouter.get("/", authenticate, ProductController.getProducts);

productRouter.get(
  "/stock-transfers",
  authenticate,
  ProductController.getStockTransfers,
);

productRouter.post(
  "/stock-transfers",
  authenticate,
  validate(createStockTransferSchema),
  ProductController.createStockTransfer,
);

productRouter.get(
  "/:identifier",
  authenticate,
  ProductController.getProductDetail,
);

productRouter.post(
  "/",
  authenticate,
  requireOrgRole("OWNER", "ADMIN"),
  uploadImageOnly.single("image"),
  validate(createProductSchema),
  ProductController.createProduct,
);

productRouter.patch(
  "/:id",
  authenticate,
  requireOrgRole("OWNER", "ADMIN"),
  uploadImageOnly.single("image"),
  validate(updateProductSchema),
  ProductController.updateProduct,
);

productRouter.patch(
  "/:id/image",
  authenticate,
  requireOrgRole("OWNER", "ADMIN"),
  uploadImageOnly.single("image"),
  ProductController.updateProductImage,
);

productRouter.delete(
  "/:id/image",
  authenticate,
  requireOrgRole("OWNER", "ADMIN"),
  ProductController.deleteProductImage,
);

productRouter.patch(
  "/:id/status",
  authenticate,
  requireOrgRole("OWNER", "ADMIN"),
  validate(updateProductStatusSchema),
  ProductController.updateProductStatus,
);

// Route "me" diletakkan SEBELUM ":branchId" agar tidak bentrok dengan requireBranchRole
productRouter.put(
  "/branches/me/products/:productId",
  authenticate,
  validate(upsertBranchProductSchema),
  ProductController.setBranchProductPricing,
);

productRouter.put(
  "/branches/:branchId/products/:productId",
  authenticate,
  requireBranchRole("BRANCH_MANAGER"),
  validate(upsertBranchProductSchema),
  ProductController.setBranchProductPricing,
);

productRouter.patch(
  "/branches/me/products/:productId/stock",
  authenticate,
  validate(updateBranchStockSchema),
  ProductController.updateBranchProductStock,
);

productRouter.patch(
  "/branches/:branchId/products/:productId/stock",
  authenticate,
  requireBranchRole("BRANCH_MANAGER"),
  validate(updateBranchStockSchema),
  ProductController.updateBranchProductStock,
);

productRouter.put(
  "/:productId/branch-pricing",
  authenticate,
  requireOrgRole("OWNER", "ADMIN"),
  validate(bulkBranchPricingSchema),
  ProductController.bulkSetBranchPricing,
);

productRouter.delete(
  "/:id",
  authenticate,
  requireOrgRole("OWNER", "ADMIN"),
  ProductController.deleteProduct,
);

export default productRouter;
