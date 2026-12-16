import { Router } from "express";
import { BranchRole } from "@crunchygreen/database";
import * as AuthController from "../controllers/auth.controller.js";
import { validate } from "../middlewares/validationMiddleware.js";
import {
  authenticate,
  requireBranchRole,
} from "../middlewares/authMiddleware.js";

import {
  loginSchema,
  registerMemberSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateProfileSchema,
  updateMemberRoleSchema,
} from "../schema/auth.schema.js";
import { strictAuthLimiter } from "../middlewares/rateLimiterMiddleware.js";

const authRouter = Router();

authRouter.post(
  "/login",
  strictAuthLimiter,
  validate(loginSchema),
  AuthController.login,
);
authRouter.post("/refresh-token", AuthController.refreshToken);
authRouter.post(
  "/forgot-password",
  strictAuthLimiter,
  validate(forgotPasswordSchema),
  AuthController.forgotPassword,
);
authRouter.post(
  "/reset-password",
  strictAuthLimiter,
  validate(resetPasswordSchema),
  AuthController.resetPassword,
);

authRouter.post(
  "/register-member",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER),
  validate(registerMemberSchema),
  AuthController.registerMember,
);

authRouter.patch(
  "/profile",
  authenticate,
  validate(updateProfileSchema),
  AuthController.updateProfile,
);

authRouter.post(
  "/change-password",
  authenticate,
  validate(changePasswordSchema),
  AuthController.changePassword,
);

authRouter.post("/logout", AuthController.logout);

authRouter.get(
  "/branch-members",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER),
  AuthController.getBranchMembers,
);
authRouter.get(
  "/branch-logs",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER),
  AuthController.getBranchAuthLogs,
);

authRouter.patch(
  "/members/:userId/role",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER),
  validate(updateMemberRoleSchema),
  AuthController.updateMemberRole,
);

authRouter.delete(
  "/members/:userId",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER),
  AuthController.deleteMember,
);

export default authRouter;
