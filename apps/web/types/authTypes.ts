export type OrganizationRoleType = "OWNER" | "ADMIN";
export type BranchRoleType = "BRANCH_MANAGER" | "CASHIER";

export interface OrganizationMembership {
  id: string;
  userId: string;
  organizationId: string;
  role: OrganizationRoleType;
  organization?: {
    id: string;
    name: string;
    slug: string;
  };
}

export interface BranchMembership {
  id: string;
  userId: string;
  branchId: string;
  role: BranchRoleType;
  branch?: {
    id: string;
    organizationId?: string;
    name: string;
    code: string;
  };
}

export interface User {
  id: string;
  name?: string;
  email: string;
  isActive?: boolean;
  organizationMemberships?: OrganizationMembership[];
  branchMemberships?: BranchMembership[];
  organizations?: OrganizationMembership[];
  branches?: BranchMembership[];
}

export interface LoginPayload {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  token: string;
  newPassword: string;
}

export interface ChangePasswordPayload {
  oldPassword: string;
  newPassword: string;
}

export interface UpdateProfilePayload {
  name: string;
  email?: string;
}

export interface RegisterMemberPayload {
  name: string;
  email: string;
  password?: string;
  organizationRole?: OrganizationRoleType;
  branchId?: string;
  branchRole?: BranchRoleType;
}

export interface GenericApiResponse {
  success?: boolean;
  status?: "success" | "fail" | "error";
  message?: string;
  resetToken?: string;
  devResetToken?: string;
}

export interface LoginApiResponse extends GenericApiResponse {
  data: {
    accessToken: string;
    user: User;
  };
}

export interface UpdateProfileApiResponse extends GenericApiResponse {
  data: User;
}

export interface RegisterMemberApiResponse extends GenericApiResponse {
  data: {
    id: string;
    name: string;
    email: string;
    isActive: boolean;
    createdAt: string;
    organizationMemberships: OrganizationMembership[];
    branchMemberships: BranchMembership[];
  };
}
