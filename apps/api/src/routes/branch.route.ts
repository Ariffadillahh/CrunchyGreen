import { Router } from "express";
import { BranchRole, OrganizationRole } from "@crunchygreen/database";
import * as BranchController from "../controllers/branch.controller.js";
import { validate } from "../middlewares/validationMiddleware.js";
import {
  authenticate,
  requireBranchRole,
  requireOrgRole,
} from "../middlewares/authMiddleware.js";
import {
  createBranchSchema,
  updateBranchSchema,
} from "../schema/branch.schema.js";

const branchRouter = Router();

branchRouter.get(
  "/",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  BranchController.getBranches,
);
branchRouter.get(
  "/:id",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER, BranchRole.CASHIER),
  BranchController.getBranchById,
);

branchRouter.post(
  "/",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  validate(createBranchSchema),
  BranchController.createBranch,
);

branchRouter.patch(
  "/:id",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  validate(updateBranchSchema),
  BranchController.updateBranch,
);

branchRouter.delete(
  "/:id",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  BranchController.deleteBranch,
);

export default branchRouter;
