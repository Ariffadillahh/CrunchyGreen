import {
  BranchMembership,
  BranchRoleType,
  GenericApiResponse,
  OrganizationMembership,
  OrganizationRoleType,
} from "./authTypes";

export interface BranchMemberItem {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt: string;
  organizationMemberships?: {
    id?: string;
    role: OrganizationRoleType;
  }[];
  branchMemberships: {
    id: string;
    role: BranchRoleType;
    branch: {
      id: string;
      name: string;
      code?: string;
    };
  }[];
  authentications?: {
    id: string;
    userId?: string;
    createdAt: string;
    revokedAt: string | null;
    expiresAt: string;
  }[];
}

export interface BranchAuthLogItem {
  id: string;
  createdAt: string;
  revokedAt: string | null;
  expiresAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    branchMemberships: {
      role: BranchRoleType;
    }[];
  };
}

export interface PaginatedBranchAuthLogs {
  logs: BranchAuthLogItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export type BranchAuthLogsResponse = PaginatedBranchAuthLogs;

export interface CreateCashierPayload {
  name: string;
  email: string;
  password: string;
  branchId?: string;
  branchRole: "CASHIER";
}

export interface RegisterMemberPayload {
  name: string;
  email: string;
  password?: string;
  organizationRole?: OrganizationRoleType;
  branchId?: string;
  branchRole?: BranchRoleType;
}

export interface UpdateMemberRolePayload {
  organizationRole?: OrganizationRoleType;
  branchId?: string;
  branchRole?: BranchRoleType;
}

export interface MemberMutationResponse extends GenericApiResponse {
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
