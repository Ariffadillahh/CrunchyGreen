import { AppError } from "../../middlewares/errorHandlerMiddleware.js";
import * as transactionRepo from "../../repositories/transaction.repository.js";
import { ValidateVoucherDTO } from "../../schema/transaction.schema.js";
import {
  TransactionUserContext,
  calculateDiscountValue,
  resolveUserAccess,
  toNumber,
} from "./transaction.helpers.js";

export const getPosOptions = async (user?: TransactionUserContext) => {
  const access = await resolveUserAccess(user);
  const now = new Date();

  const [discounts, taxes, allBranches, channels] = await Promise.all([
    transactionRepo.findActiveDiscounts(access.organizationId, now),
    transactionRepo.findActiveTaxes(access.organizationId),
    transactionRepo.findActiveBranchesByOrganization(access.organizationId),
    transactionRepo.findActiveSalesChannels(access.organizationId),
  ]);

  const branches = access.isOrgAdminOrOwner
    ? allBranches
    : access.branchId
      ? allBranches.filter((b) => b.id === access.branchId)
      : [];

  return {
    branches,
    channels: channels.map((c) => ({
      id: c.id,
      name: c.name,
      code: c.code,
    })),
    discounts: discounts.map((d) => ({
      id: d.id,
      name: d.name,
      type: d.type,
      value: toNumber(d.value),
      startsAt: d.startsAt,
      endsAt: d.endsAt,
    })),
    taxes: taxes.map((t) => ({
      id: t.id,
      name: t.name,
      rate: toNumber(t.rate),
    })),
  };
};

export const validateVoucher = async (
  user: TransactionUserContext | undefined,
  dto: ValidateVoucherDTO,
) => {
  const access = await resolveUserAccess(user);
  const voucher = await transactionRepo.findVoucherByCode(
    access.organizationId,
    dto.code.trim(),
  );

  if (!voucher) {
    throw new AppError("Kode voucher tidak ditemukan", 404);
  }

  const now = new Date();
  if (!voucher.isActive) {
    throw new AppError("Voucher sedang tidak aktif", 400);
  }
  if (voucher.startsAt && voucher.startsAt > now) {
    throw new AppError("Voucher belum berlaku", 400);
  }
  if (voucher.endsAt && voucher.endsAt < now) {
    throw new AppError("Voucher sudah kedaluwarsa", 400);
  }
  if (voucher.usageLimit !== null && voucher.usedCount >= voucher.usageLimit) {
    throw new AppError("Kuota penggunaan voucher sudah habis", 400);
  }

  const minPurchase = toNumber(voucher.minimumPurchase);
  if (minPurchase > 0 && dto.subtotal < minPurchase) {
    throw new AppError(
      `Minimum pembelian untuk voucher ini adalah Rp ${minPurchase.toLocaleString("id-ID")}`,
      400,
    );
  }

  const discountAmount = calculateDiscountValue(
    voucher.type,
    toNumber(voucher.value),
    dto.subtotal,
    voucher.maxDiscountAmount ? toNumber(voucher.maxDiscountAmount) : null,
  );

  return {
    id: voucher.id,
    code: voucher.code,
    name: voucher.name,
    type: voucher.type,
    value: toNumber(voucher.value),
    minimumPurchase: voucher.minimumPurchase
      ? toNumber(voucher.minimumPurchase)
      : null,
    maxDiscountAmount: voucher.maxDiscountAmount
      ? toNumber(voucher.maxDiscountAmount)
      : null,
    discountAmount,
  };
};
