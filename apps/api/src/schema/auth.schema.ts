import Joi from "joi";
import { OrganizationRole, BranchRole } from "@crunchygreen/database";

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
  password?: string;
  organizationRole?: OrganizationRole;
  branchId?: string;
  branchRole?: BranchRole;
}

export interface ChangePasswordDTO {
  oldPassword: string;
  newPassword: string;
}

export interface UpdateProfileDTO {
  name: string;
  email?: string;
}

export interface UpdateMemberRoleDTO {
  organizationRole?: OrganizationRole;
  branchId?: string;
  branchRole?: BranchRole;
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
  .xor("organizationRole", "branchRole")
  .messages({
    "object.xor":
      "Satu user hanya boleh memiliki satu role (Organisasi atau Cabang, tidak keduanya)",
    "object.missing": "Role wajib dipilih (organizationRole atau branchRole)",
  });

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

export const updateProfileSchema = Joi.object<UpdateProfileDTO>({
  name: Joi.string().trim().min(2).max(100).required().messages({
    "string.min": "Nama minimal 2 karakter",
    "string.max": "Nama maksimal 100 karakter",
    "any.required": "Nama wajib diisi",
  }),
  email: Joi.string().email().trim().lowercase().optional().messages({
    "string.email": "Format email tidak valid",
  }),
});

export const updateMemberRoleSchema = Joi.object<UpdateMemberRoleDTO>({
  organizationRole: Joi.string().valid("OWNER", "ADMIN").optional(),
  branchId: Joi.string().uuid().optional(),
  branchRole: Joi.string().valid("BRANCH_MANAGER", "CASHIER").optional(),
})
  .and("branchId", "branchRole")
  .xor("organizationRole", "branchRole")
  .messages({
    "object.xor":
      "Satu user hanya boleh memiliki satu role (Organisasi atau Cabang, tidak keduanya)",
    "object.missing":
      "Role baru wajib dipilih (organizationRole atau branchRole)",
  });
