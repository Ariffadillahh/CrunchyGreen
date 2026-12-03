import { randomInt } from "node:crypto";
import { redis } from "../../lib/redis.js";
import {
  BranchRole,
  DiscountType,
  OrganizationRole,
  Prisma,
} from "@crunchygreen/database";
import { AppError } from "../../middlewares/errorHandlerMiddleware.js";
import * as transactionRepo from "../../repositories/transaction.repository.js";

export interface TransactionUserContext {
  id: string;
  email?: string;
  activeOrganizationId?: string;
  organizationRole?: OrganizationRole | string;
  activeBranchId?: string;
  branchRole?: BranchRole | string;
}

export interface ResolvedUserAccess {
  userId: string;
  organizationId: string;
  organizationRole?: OrganizationRole | string;
  branchId?: string;
  branchRole?: BranchRole | string;
  isOrgAdminOrOwner: boolean;
  isManagerOrHigher: boolean;
}

export const roundMoney = (value: number): number =>
  Math.round(value * 100) / 100;

export const toNumber = (
  value: Prisma.Decimal | number | string | null | undefined,
): number => {
  if (value === null || value === undefined) return 0;
  return Number(value);
};

export const resolveUserAccess = async (
  user?: TransactionUserContext,
): Promise<ResolvedUserAccess> => {
  if (!user?.id) {
    throw new AppError("Pengguna tidak terautentikasi", 401);
  }

  const dbUser = await transactionRepo.findUserAccessContext(user.id);
  if (!dbUser || !dbUser.isActive) {
    throw new AppError("Akun pengguna tidak aktif atau tidak ditemukan", 403);
  }

  let organizationId = user.activeOrganizationId;
  let organizationRole = user.organizationRole;
  let branchId = user.activeBranchId;
  let branchRole = user.branchRole;

  if (!organizationId || (!organizationRole && !branchRole)) {
    const orgMembership = dbUser.organizationMemberships[0];
    const branchMembership = dbUser.branchMemberships[0];

    organizationId =
      organizationId ||
      orgMembership?.organizationId ||
      branchMembership?.branch.organizationId;
    organizationRole = organizationRole || orgMembership?.role;
    branchId = branchId || branchMembership?.branchId;
    branchRole = branchRole || branchMembership?.role;
  }

  if (!organizationId && branchId) {
    organizationId =
      (await transactionRepo.findOrganizationIdByBranchId(branchId)) ||
      undefined;
  }

  if (!organizationId) {
    throw new AppError(
      "Organization ID tidak ditemukan pada sesi pengguna",
      401,
    );
  }

  const orgAdminOrOwner =
    organizationRole === OrganizationRole.OWNER ||
    organizationRole === OrganizationRole.ADMIN;

  const managerOrHigher =
    orgAdminOrOwner || branchRole === BranchRole.BRANCH_MANAGER;

  return {
    userId: user.id,
    organizationId,
    organizationRole,
    branchId,
    branchRole,
    isOrgAdminOrOwner: orgAdminOrOwner,
    isManagerOrHigher: managerOrHigher,
  };
};

export const resolveBranchId = async (
  access: ResolvedUserAccess,
  requestedBranchId?: string,
): Promise<string> => {
  if (access.isOrgAdminOrOwner) {
    if (requestedBranchId) {
      const branch = await transactionRepo.findBranchById(
        access.organizationId,
        requestedBranchId,
      );
      if (!branch) {
        throw new AppError("Cabang tidak ditemukan pada organisasi ini", 404);
      }
      return branch.id;
    }

    if (access.branchId) {
      const branch = await transactionRepo.findBranchById(
        access.organizationId,
        access.branchId,
      );
      if (branch) return branch.id;
    }

    const branches = await transactionRepo.findActiveBranchesByOrganization(
      access.organizationId,
    );
    if (branches.length > 0) {
      return branches[0].id;
    }

    throw new AppError("Tidak ada cabang aktif yang tersedia", 400);
  }

  if (!access.branchId) {
    throw new AppError("Cabang aktif tidak ditemukan pada sesi pengguna", 400);
  }

  if (requestedBranchId && requestedBranchId !== access.branchId) {
    throw new AppError(
      "Anda tidak memiliki izin mengakses transaksi cabang lain",
      403,
    );
  }

  return access.branchId;
};

const formatDateCode = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}${m}${d}`;
};

export const generateTransactionNumber = async (
  tx: Prisma.TransactionClient,
  branchId: string,
  branchCode: string,
): Promise<string> => {
  const cleanCode =
    branchCode
      .replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase()
      .slice(0, 6) || "BR";
  const datePart = formatDateCode(new Date());

  for (let attempt = 0; attempt < 10; attempt++) {
    const seq = randomInt(1000, 9999);
    const candidate = `TRX-${cleanCode}-${datePart}-${seq}`;
    const existing = await tx.transaction.findUnique({
      where: {
        branchId_transactionNumber: {
          branchId,
          transactionNumber: candidate,
        },
      },
      select: { id: true },
    });
    if (!existing) return candidate;
  }

  return `TRX-${cleanCode}-${datePart}-${Date.now().toString().slice(-6)}`;
};

export const generateRefundNumber = async (
  tx: Prisma.TransactionClient,
  branchCode: string,
): Promise<string> => {
  const cleanCode =
    branchCode
      .replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase()
      .slice(0, 6) || "BR";
  const datePart = formatDateCode(new Date());

  for (let attempt = 0; attempt < 10; attempt++) {
    const seq = randomInt(1000, 9999);
    const candidate = `RFD-${cleanCode}-${datePart}-${seq}`;
    const existing = await tx.refund.findUnique({
      where: { refundNumber: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }

  return `RFD-${cleanCode}-${datePart}-${Date.now().toString().slice(-6)}`;
};

export const invalidateProductCache = async (
  organizationId: string,
): Promise<void> => {
  try {
    const prodKeys = await redis.keys(`org:${organizationId}:products:*`);
    if (prodKeys.length > 0) {
      await redis.del(...prodKeys);
    }
  } catch {
    return;
  }
};

export const calculateDiscountValue = (
  type: DiscountType,
  value: number,
  baseAmount: number,
  maxDiscount?: number | null,
): number => {
  let amount =
    type === DiscountType.PERCENTAGE ? (baseAmount * value) / 100 : value;

  if (maxDiscount !== null && maxDiscount !== undefined && maxDiscount > 0) {
    amount = Math.min(amount, maxDiscount);
  }

  return roundMoney(Math.max(0, Math.min(amount, baseAmount)));
};

export const buildDateRangeFilter = (
  startDate?: string,
  endDate?: string,
): Prisma.DateTimeFilter | undefined => {
  if (!startDate && !endDate) return undefined;

  const filter: Prisma.DateTimeFilter = {};
  if (startDate) {
    const start = new Date(startDate);
    if (!Number.isNaN(start.getTime())) {
      filter.gte = start;
    }
  }
  if (endDate) {
    const end = new Date(endDate);
    if (!Number.isNaN(end.getTime())) {
      if (endDate.length <= 10) {
        end.setHours(23, 59, 59, 999);
      }
      filter.lte = end;
    }
  }
  return filter;
};
