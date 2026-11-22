export interface BranchMemberItem {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt: string;
  branchMemberships: {
    id: string;
    role: "BRANCH_MANAGER" | "CASHIER";
    branch: {
      id: string;
      name: string;
      code: string;
    };
  }[];
  authentications: {
    id: string;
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
      role: "BRANCH_MANAGER" | "CASHIER";
    }[];
  };
}

export interface CreateCashierPayload {
  name: string;
  email: string;
  password: string;
  branchId?: string;
  branchRole: "CASHIER";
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

export interface RegisterMemberPayload {
  name: string;
  email: string;
  password?: string;
  organizationRole?: "ADMIN";
  branchId?: string;
  branchRole?: "BRANCH_MANAGER" | "CASHIER";
}
