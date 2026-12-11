import { Router } from "express";
import { BranchRole, OrganizationRole } from "@crunchygreen/database";
import * as categoryController from "../controllers/category.controller.js";
import {
  authenticate,
  requireBranchRole,
  requireOrgRole,
} from "../middlewares/authMiddleware.js";

const router = Router();

router.use(authenticate);

router.get(
  "/",
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  categoryController.getCategories,
);
router.get(
  "/:id",
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  categoryController.getCategoryDetail,
);
router.post(
  "/",
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  categoryController.createCategory,
);
router.patch(
  "/:id",
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  categoryController.updateCategory,
);
router.delete(
  "/:id",
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  categoryController.deleteCategory,
);

export default router;
