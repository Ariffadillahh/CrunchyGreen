import { Router } from "express";
import * as AuthController from "../controllers/auth.controller.js";
import { validate } from "../middlewares/validationMiddleware.js";
import { authenticate } from "../middlewares/authMiddleware.js";

import {
  loginSchema,
  registerMemberSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateProfileSchema,
  updateMemberRoleSchema,
} from "../schema/auth.schema.js";

const authRouter = Router();

authRouter.post("/login", validate(loginSchema), AuthController.login);
authRouter.post("/refresh-token", AuthController.refreshToken);
authRouter.post(
  "/forgot-password",
  validate(forgotPasswordSchema),
  AuthController.forgotPassword,
);
authRouter.post(
  "/reset-password",
  validate(resetPasswordSchema),
  AuthController.resetPassword,
);

authRouter.post(
  "/register-member",
  authenticate,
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
  AuthController.getBranchMembers,
);
authRouter.get("/branch-logs", authenticate, AuthController.getBranchAuthLogs);

authRouter.patch(
  "/members/:userId/role",
  authenticate,
  validate(updateMemberRoleSchema),
  AuthController.updateMemberRole,
);

authRouter.delete(
  "/members/:userId",
  authenticate,
  AuthController.deleteMember,
);

export default authRouter;
