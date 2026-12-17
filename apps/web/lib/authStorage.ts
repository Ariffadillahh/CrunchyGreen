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
