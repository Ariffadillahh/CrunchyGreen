import { randomInt } from "node:crypto";
import { redis } from "../../lib/redis.js";
import {
  BranchRole,
  DiscountType,
  OrganizationRole,
  Prisma,
} from "../../generated/prisma/client.js";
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

export const roundMoney = (value: number): number =>
  Math.round(value * 100) / 100;

export const toNumber = (
  value: Prisma.Decimal | number | string | null | undefined,
): number => {
  if (value === null || value === undefined) return 0;
  return Number(value);
};

export const isOrgAdminOrOwner = (user?: TransactionUserContext): boolean => {
  return (
    user?.organizationRole === OrganizationRole.OWNER ||
    user?.organizationRole === OrganizationRole.ADMIN
  );
};

export const isManagerOrHigher = (user?: TransactionUserContext): boolean => {
  return (
    isOrgAdminOrOwner(user) || user?.branchRole === BranchRole.BRANCH_MANAGER
  );
};

export const resolveOrganizationId = async (
  user?: TransactionUserContext,
): Promise<string> => {
  if (user?.activeOrganizationId) return user.activeOrganizationId;

  if (user?.activeBranchId) {
    const orgId = await transactionRepo.findOrganizationIdByBranchId(
      user.activeBranchId,
    );
    if (orgId) return orgId;
  }

  if (user?.id) {
    const orgId = await transactionRepo.findOrganizationIdByUserId(user.id);
    if (orgId) return orgId;
  }

  throw new AppError("Organization ID tidak ditemukan pada sesi pengguna", 401);
};

export const resolveBranchId = async (
  user: TransactionUserContext | undefined,
  organizationId: string,
  requestedBranchId?: string,
): Promise<string> => {
  if (isOrgAdminOrOwner(user)) {
    if (requestedBranchId) {
      const branch = await transactionRepo.findBranchById(
        organizationId,
        requestedBranchId,
      );
      if (!branch) {
        throw new AppError("Cabang tidak ditemukan pada organisasi ini", 404);
      }
      return branch.id;
    }

    if (user?.activeBranchId) {
      const branch = await transactionRepo.findBranchById(
        organizationId,
        user.activeBranchId,
      );
      if (branch) return branch.id;
    }

    const branches =
      await transactionRepo.findActiveBranchesByOrganization(organizationId);
    if (branches.length > 0) {
      return branches[0].id;
    }

    throw new AppError("Tidak ada cabang aktif yang tersedia", 400);
  }

  const userBranchId =
    user?.activeBranchId ||
    (user?.id ? await transactionRepo.findBranchIdByUserId(user.id) : null);

  if (!userBranchId) {
    throw new AppError("Cabang aktif tidak ditemukan pada sesi pengguna", 400);
  }

  if (requestedBranchId && requestedBranchId !== userBranchId) {
    throw new AppError(
      "Anda tidak memiliki izin mengakses transaksi cabang lain",
      403,
    );
  }

  return userBranchId;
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
