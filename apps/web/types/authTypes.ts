export interface OrganizationRole {
  OWNER: "OWNER";
  ADMIN: "ADMIN";
}

export interface BranchRole {
  BRANCH_MANAGER: "BRANCH_MANAGER";
  CASHIER: "CASHIER";
}

export interface OrganizationMembership {
  id: string;
  userId: string;
  organizationId: string;
  role: "OWNER" | "ADMIN";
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
  role: "BRANCH_MANAGER" | "CASHIER";
  branch?: {
    id: string;
    name: string;
    code: string;
  };
}

export interface User {
  id: string;
  name?: string;
  email: string;
  organizations?: OrganizationMembership[];
  branches?: BranchMembership[];
}

export interface LoginPayload {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterMemberPayload {
  name: string;
  email: string;
  password: string;
  organizationId: string;
  orgRole?: "OWNER" | "ADMIN";
  branchId?: string;
  branchRole?: "BRANCH_MANAGER" | "CASHIER";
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

export interface GenericApiResponse {
  status: "success" | "fail" | "error";
  message: string;
  devResetToken?: string;
}

export interface LoginApiResponse extends GenericApiResponse {
  data: {
    accessToken: string;
    user: User;
  };
}

export interface RegisterMemberApiResponse extends GenericApiResponse {
  data: {
    id: string;
    name: string;
    email: string;
  };
}

export interface OrganizationRole {
  OWNER: "OWNER";
  ADMIN: "ADMIN";
}

export interface BranchRole {
  BRANCH_MANAGER: "BRANCH_MANAGER";
  CASHIER: "CASHIER";
}
