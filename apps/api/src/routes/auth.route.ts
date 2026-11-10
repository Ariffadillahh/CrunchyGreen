import { Router } from "express";
import { AuthController } from "../controllers/auth.controller.js";
import { validate } from "../middlewares/validationMiddleware.js";
import { authenticate, requireOrgRole } from "../middlewares/authMiddleware.js";

import {
  loginSchema,
  registerMemberSchema,
  refreshTokenSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "../schema/auth.schema.js";
import { OrganizationRole } from "../generated/prisma/enums.js";

const authRouter = Router();
const authController = new AuthController();

authRouter.post("/login", validate(loginSchema), authController.login);
authRouter.post(
  "/refresh-token",
  validate(refreshTokenSchema),
  authController.refreshToken,
);
authRouter.post(
  "/forgot-password",
  validate(forgotPasswordSchema),
  authController.forgotPassword,
);
authRouter.post(
  "/reset-password",
  validate(resetPasswordSchema),
  authController.resetPassword,
);

authRouter.post(
  "/register-member",
  authenticate,
  validate(registerMemberSchema),
  authController.registerMember,
);

authRouter.post(
  "/change-password",
  authenticate,
  validate(changePasswordSchema),
  authController.changePassword,
);
authRouter.post("/logout", authController.logout);

export default authRouter;
