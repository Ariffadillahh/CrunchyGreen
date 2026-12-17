export function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split("=").slice(1).join("=")) : null;
}

export function deleteCookie(name: string) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=; path=/; max-age=0`;
}

export function readUser<T>(): T | null {
  if (typeof window === "undefined") return null;
  try {
    const fromStorage =
      localStorage.getItem("user") || sessionStorage.getItem("user");
    if (fromStorage) return JSON.parse(fromStorage) as T;

    const fromCookie = readCookie("userInfo");
    return fromCookie ? (JSON.parse(fromCookie) as T) : null;
  } catch {
    return null;
  }
}

type BranchItem = {
  id?: string;
  branchId?: string;
  branch?: { id?: string };
};

type UserWithBranch = {
  branchId?: string;
  branchMemberships?: BranchItem[];
  branches?: BranchItem[];
};

export function readBranchId(): string | undefined {
  const user = readUser<UserWithBranch>();
  if (!user) return undefined;

  if (user.branchId) return user.branchId;

  const membership = user.branchMemberships?.[0];
  if (membership?.branchId) return membership.branchId;
  if (membership?.branch?.id) return membership.branch.id;

  const branch = user.branches?.[0];
  if (branch?.branchId) return branch.branchId;
  if (branch?.branch?.id) return branch.branch.id;
  if (branch?.id) return branch.id;

  return undefined;
}

type OrgItem = {
  id?: string;
  organizationId?: string;
  organization?: { id?: string };
};

type UserWithOrg = {
  organizationId?: string;
  organizationMemberships?: OrgItem[];
  organizations?: OrgItem[];
};

export function readOrganizationId(): string | undefined {
  const user = readUser<UserWithOrg>();
  if (!user) return undefined;

  if (user.organizationId) return user.organizationId;

  const membership = user.organizationMemberships?.[0];
  if (membership?.organizationId) return membership.organizationId;
  if (membership?.organization?.id) return membership.organization.id;

  const org = user.organizations?.[0];
  if (org?.organizationId) return org.organizationId;
  if (org?.organization?.id) return org.organization.id;
  if (org?.id) return org.id;

  return undefined;
}
