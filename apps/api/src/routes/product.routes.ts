import { Router } from "express";
import * as ProductController from "../controllers/product.controller.js";
import { validate } from "../middlewares/validationMiddleware.js";
import { authenticate } from "../middlewares/authMiddleware.js";

import {
  createProductSchema,
  updateProductSchema,
  updateProductStatusSchema,
  upsertBranchProductSchema,
  bulkBranchPricingSchema,
} from "../schema/product.schema.js";
import { uploadImageOnly } from "../middlewares/uploadMiddleware.js";

const productRouter = Router();

productRouter.get("/", authenticate, ProductController.getProducts);
productRouter.get(
  "/:identifier",
  authenticate,
  ProductController.getProductDetail,
);

productRouter.post(
  "/",
  authenticate,
  uploadImageOnly.single("image"),
  validate(createProductSchema),
  ProductController.createProduct,
);

productRouter.patch(
  "/:id",
  authenticate,
  uploadImageOnly.single("image"),
  validate(updateProductSchema),
  ProductController.updateProduct,
);

productRouter.patch(
  "/:id/image",
  authenticate,
  uploadImageOnly.single("image"),
  ProductController.updateProductImage,
);

productRouter.delete(
  "/:id/image",
  authenticate,
  ProductController.deleteProductImage,
);

productRouter.patch(
  "/:id/status",
  authenticate,
  validate(updateProductStatusSchema),
  ProductController.updateProductStatus,
);

productRouter.put(
  "/branches/:branchId/products/:productId",
  authenticate,
  validate(upsertBranchProductSchema),
  ProductController.setBranchProductPricing,
);

productRouter.put(
  "/:productId/branch-pricing",
  authenticate,
  validate(bulkBranchPricingSchema),
  ProductController.bulkSetBranchPricing,
);

export default productRouter;
