import Joi from "joi";
import { OrganizationRole, BranchRole } from "../generated/prisma/client.js";

export interface LoginDTO {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RefreshTokenDTO {
  refreshToken: string;
}

export interface ForgotPasswordDTO {
  email: string;
}

export interface ResetPasswordDTO {
  token: string;
  newPassword: string;
}

export interface RegisterMemberDTO {
  name: string;
  email: string;
  password: string;
  organizationRole?: OrganizationRole;
  branchId?: string;
  branchRole?: BranchRole;
}

export interface ChangePasswordDTO {
  oldPassword: string;
  newPassword: string;
}

export const loginSchema = Joi.object<LoginDTO>({
  email: Joi.string().email().trim().lowercase().required(),
  password: Joi.string().required(),
  rememberMe: Joi.boolean().default(false).optional(),
});

export const refreshTokenSchema = Joi.object<RefreshTokenDTO>({
  refreshToken: Joi.string().required(),
});

export const forgotPasswordSchema = Joi.object<ForgotPasswordDTO>({
  email: Joi.string().email().trim().lowercase().required(),
});

export const resetPasswordSchema = Joi.object<ResetPasswordDTO>({
  token: Joi.string().required(),
  newPassword: Joi.string().min(8).max(100).required(),
});

export const registerMemberSchema = Joi.object<RegisterMemberDTO>({
  name: Joi.string().trim().min(2).max(100).required(),
  email: Joi.string().email().trim().lowercase().required(),
  password: Joi.string().min(8).max(100).optional(),
  organizationRole: Joi.string().valid("OWNER", "ADMIN").optional(),
  branchId: Joi.string().uuid().optional(),
  branchRole: Joi.string().valid("BRANCH_MANAGER", "CASHIER").optional(),
})
  .and("branchId", "branchRole")
  .or("organizationRole", "branchId");

export const changePasswordSchema = Joi.object<ChangePasswordDTO>({
  oldPassword: Joi.string().required(),
  newPassword: Joi.string()
    .min(8)
    .max(100)
    .invalid(Joi.ref("oldPassword"))
    .required()
    .messages({
      "any.invalid": "Password baru tidak boleh sama dengan password lama",
    }),
});
