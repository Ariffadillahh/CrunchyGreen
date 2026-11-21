import { Router } from "express";
import * as BranchController from "../controllers/branch.controller.js";
import { validate } from "../middlewares/validationMiddleware.js";
import { authenticate, requireOrgRole } from "../middlewares/authMiddleware.js";
import {
  createBranchSchema,
  updateBranchSchema,
} from "../schema/branch.schema.js";

const branchRouter = Router();

branchRouter.get("/", authenticate, BranchController.getBranches);
branchRouter.get("/:id", authenticate, BranchController.getBranchById);

branchRouter.post(
  "/",
  authenticate,
  requireOrgRole("OWNER", "ADMIN"),
  validate(createBranchSchema),
  BranchController.createBranch,
);

branchRouter.patch(
  "/:id",
  authenticate,
  requireOrgRole("OWNER", "ADMIN"),
  validate(updateBranchSchema),
  BranchController.updateBranch,
);

branchRouter.delete(
  "/:id",
  authenticate,
  requireOrgRole("OWNER", "ADMIN"),
  BranchController.deleteBranch,
);

export default branchRouter;
