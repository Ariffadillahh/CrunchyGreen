import { prisma } from "../../lib/prisma.js";
import { DiscountType } from "@crunchygreen/database";
import { AppError } from "../../middlewares/errorHandlerMiddleware.js";
import {
  CreateDiscountDTO,
  CreateSalesChannelDTO,
  CreateTaxDTO,
  CreateVoucherDTO,
  UpdateDiscountDTO,
  UpdateSalesChannelDTO,
  UpdateTaxDTO,
  UpdateVoucherDTO,
} from "../../schema/transaction.schema.js";
import {
  TransactionUserContext,
  resolveUserAccess,
  toNumber,
} from "./transaction.helpers.js";

const requireOrgAdminAccess = async (user?: TransactionUserContext) => {
  const access = await resolveUserAccess(user);
  if (!access.isOrgAdminOrOwner) {
    throw new AppError(
      "Hanya Owner atau Admin yang dapat mengelola diskon, pajak, dan voucher",
      403,
    );
  }
  return access;
};

const parseOptionalDate = (value?: string | null): Date | null | undefined => {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const getPromotions = async (user?: TransactionUserContext) => {
  const access = await requireOrgAdminAccess(user);

  const [discounts, taxes, vouchers, channels] = await Promise.all([
    prisma.discount.findMany({
      where: { organizationId: access.organizationId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.tax.findMany({
      where: { organizationId: access.organizationId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.voucher.findMany({
      where: { organizationId: access.organizationId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.salesChannel.findMany({
      where: { organizationId: access.organizationId },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return {
    discounts: discounts.map((d) => ({
      ...d,
      value: toNumber(d.value),
    })),
    taxes: taxes.map((t) => ({
      ...t,
      rate: toNumber(t.rate),
    })),
    vouchers: vouchers.map((v) => ({
      ...v,
      value: toNumber(v.value),
      minimumPurchase: v.minimumPurchase ? toNumber(v.minimumPurchase) : null,
      maxDiscountAmount: v.maxDiscountAmount
        ? toNumber(v.maxDiscountAmount)
        : null,
    })),
    channels,
  };
};

export const createDiscount = async (
  user: TransactionUserContext | undefined,
  dto: CreateDiscountDTO,
) => {
  const access = await requireOrgAdminAccess(user);
  if (dto.type === DiscountType.PERCENTAGE && dto.value > 100) {
    throw new AppError("Persentase diskon maksimal 100%", 400);
  }

  const created = await prisma.discount.create({
    data: {
      organizationId: access.organizationId,
      name: dto.name.trim(),
      type: dto.type,
      value: dto.value,
      isActive: dto.isActive ?? true,
      startsAt: parseOptionalDate(dto.startsAt) ?? null,
      endsAt: parseOptionalDate(dto.endsAt) ?? null,
    },
  });

  return { ...created, value: toNumber(created.value) };
};

export const updateDiscount = async (
  user: TransactionUserContext | undefined,
  discountId: string,
  dto: UpdateDiscountDTO,
) => {
  const access = await requireOrgAdminAccess(user);
  const existing = await prisma.discount.findFirst({
    where: { id: discountId, organizationId: access.organizationId },
  });
  if (!existing) {
    throw new AppError("Diskon tidak ditemukan", 404);
  }

  const nextType = dto.type ?? existing.type;
  const nextValue = dto.value ?? toNumber(existing.value);
  if (nextType === DiscountType.PERCENTAGE && nextValue > 100) {
    throw new AppError("Persentase diskon maksimal 100%", 400);
  }

  const updated = await prisma.discount.update({
    where: { id: existing.id },
    data: {
      ...(dto.name !== undefined && { name: dto.name.trim() }),
      ...(dto.type !== undefined && { type: dto.type }),
      ...(dto.value !== undefined && { value: dto.value }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      ...(dto.startsAt !== undefined && {
        startsAt: parseOptionalDate(dto.startsAt),
      }),
      ...(dto.endsAt !== undefined && {
        endsAt: parseOptionalDate(dto.endsAt),
      }),
    },
  });

  return { ...updated, value: toNumber(updated.value) };
};

export const deleteDiscount = async (
  user: TransactionUserContext | undefined,
  discountId: string,
) => {
  const access = await requireOrgAdminAccess(user);
  const existing = await prisma.discount.findFirst({
    where: { id: discountId, organizationId: access.organizationId },
  });
  if (!existing) {
    throw new AppError("Diskon tidak ditemukan", 404);
  }

  await prisma.discount.delete({ where: { id: existing.id } });
};

export const createTax = async (
  user: TransactionUserContext | undefined,
  dto: CreateTaxDTO,
) => {
  const access = await requireOrgAdminAccess(user);
  const created = await prisma.tax.create({
    data: {
      organizationId: access.organizationId,
      name: dto.name.trim(),
      rate: dto.rate,
      isActive: dto.isActive ?? true,
    },
  });

  return { ...created, rate: toNumber(created.rate) };
};

export const updateTax = async (
  user: TransactionUserContext | undefined,
  taxId: string,
  dto: UpdateTaxDTO,
) => {
  const access = await requireOrgAdminAccess(user);
  const existing = await prisma.tax.findFirst({
    where: { id: taxId, organizationId: access.organizationId },
  });
  if (!existing) {
    throw new AppError("Pajak tidak ditemukan", 404);
  }

  const updated = await prisma.tax.update({
    where: { id: existing.id },
    data: {
      ...(dto.name !== undefined && { name: dto.name.trim() }),
      ...(dto.rate !== undefined && { rate: dto.rate }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
    },
  });

  return { ...updated, rate: toNumber(updated.rate) };
};

export const deleteTax = async (
  user: TransactionUserContext | undefined,
  taxId: string,
) => {
  const access = await requireOrgAdminAccess(user);
  const existing = await prisma.tax.findFirst({
    where: { id: taxId, organizationId: access.organizationId },
  });
  if (!existing) {
    throw new AppError("Pajak tidak ditemukan", 404);
  }

  await prisma.tax.delete({ where: { id: existing.id } });
};

export const createVoucher = async (
  user: TransactionUserContext | undefined,
  dto: CreateVoucherDTO,
) => {
  const access = await requireOrgAdminAccess(user);
  if (dto.type === DiscountType.PERCENTAGE && dto.value > 100) {
    throw new AppError("Persentase voucher maksimal 100%", 400);
  }

  const normalizedCode = dto.code.trim().toUpperCase();
  const duplicate = await prisma.voucher.findUnique({
    where: {
      organizationId_code: {
        organizationId: access.organizationId,
        code: normalizedCode,
      },
    },
  });
  if (duplicate) {
    throw new AppError(`Kode voucher "${normalizedCode}" sudah digunakan`, 409);
  }

  const created = await prisma.voucher.create({
    data: {
      organizationId: access.organizationId,
      code: normalizedCode,
      name: dto.name?.trim() || null,
      type: dto.type,
      value: dto.value,
      minimumPurchase: dto.minimumPurchase ?? null,
      maxDiscountAmount: dto.maxDiscountAmount ?? null,
      usageLimit: dto.usageLimit ?? null,
      isActive: dto.isActive ?? true,
      startsAt: parseOptionalDate(dto.startsAt) ?? null,
      endsAt: parseOptionalDate(dto.endsAt) ?? null,
    },
  });

  return {
    ...created,
    value: toNumber(created.value),
    minimumPurchase: created.minimumPurchase
      ? toNumber(created.minimumPurchase)
      : null,
    maxDiscountAmount: created.maxDiscountAmount
      ? toNumber(created.maxDiscountAmount)
      : null,
  };
};

export const updateVoucher = async (
  user: TransactionUserContext | undefined,
  voucherId: string,
  dto: UpdateVoucherDTO,
) => {
  const access = await requireOrgAdminAccess(user);
  const existing = await prisma.voucher.findFirst({
    where: { id: voucherId, organizationId: access.organizationId },
  });
  if (!existing) {
    throw new AppError("Voucher tidak ditemukan", 404);
  }

  const nextType = dto.type ?? existing.type;
  const nextValue = dto.value ?? toNumber(existing.value);
  if (nextType === DiscountType.PERCENTAGE && nextValue > 100) {
    throw new AppError("Persentase voucher maksimal 100%", 400);
  }

  const updated = await prisma.voucher.update({
    where: { id: existing.id },
    data: {
      ...(dto.code !== undefined && { code: dto.code.trim().toUpperCase() }),
      ...(dto.name !== undefined && { name: dto.name?.trim() || null }),
      ...(dto.type !== undefined && { type: dto.type }),
      ...(dto.value !== undefined && { value: dto.value }),
      ...(dto.minimumPurchase !== undefined && {
        minimumPurchase: dto.minimumPurchase,
      }),
      ...(dto.maxDiscountAmount !== undefined && {
        maxDiscountAmount: dto.maxDiscountAmount,
      }),
      ...(dto.usageLimit !== undefined && { usageLimit: dto.usageLimit }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      ...(dto.startsAt !== undefined && {
        startsAt: parseOptionalDate(dto.startsAt),
      }),
      ...(dto.endsAt !== undefined && {
        endsAt: parseOptionalDate(dto.endsAt),
      }),
    },
  });

  return {
    ...updated,
    value: toNumber(updated.value),
    minimumPurchase: updated.minimumPurchase
      ? toNumber(updated.minimumPurchase)
      : null,
    maxDiscountAmount: updated.maxDiscountAmount
      ? toNumber(updated.maxDiscountAmount)
      : null,
  };
};

export const deleteVoucher = async (
  user: TransactionUserContext | undefined,
  voucherId: string,
) => {
  const access = await requireOrgAdminAccess(user);
  const existing = await prisma.voucher.findFirst({
    where: { id: voucherId, organizationId: access.organizationId },
  });
  if (!existing) {
    throw new AppError("Voucher tidak ditemukan", 404);
  }

  await prisma.voucher.delete({ where: { id: existing.id } });
};

export const createSalesChannel = async (
  user: TransactionUserContext | undefined,
  dto: CreateSalesChannelDTO,
) => {
  const access = await requireOrgAdminAccess(user);
  const normalizedCode = dto.code.trim().toUpperCase();

  const duplicate = await prisma.salesChannel.findUnique({
    where: {
      organizationId_code: {
        organizationId: access.organizationId,
        code: normalizedCode,
      },
    },
  });
  if (duplicate) {
    throw new AppError(
      `Kode channel "${normalizedCode}" sudah digunakan`,
      409,
    );
  }

  return prisma.salesChannel.create({
    data: {
      organizationId: access.organizationId,
      name: dto.name.trim(),
      code: normalizedCode,
      isActive: dto.isActive ?? true,
    },
  });
};

export const updateSalesChannel = async (
  user: TransactionUserContext | undefined,
  channelId: string,
  dto: UpdateSalesChannelDTO,
) => {
  const access = await requireOrgAdminAccess(user);
  const existing = await prisma.salesChannel.findFirst({
    where: { id: channelId, organizationId: access.organizationId },
  });
  if (!existing) {
    throw new AppError("Channel penjualan tidak ditemukan", 404);
  }

  let normalizedCode: string | undefined;
  if (dto.code !== undefined) {
    normalizedCode = dto.code.trim().toUpperCase();
    if (normalizedCode !== existing.code) {
      const duplicate = await prisma.salesChannel.findUnique({
        where: {
          organizationId_code: {
            organizationId: access.organizationId,
            code: normalizedCode,
          },
        },
      });
      if (duplicate) {
        throw new AppError(
          `Kode channel "${normalizedCode}" sudah digunakan`,
          409,
        );
      }
    }
  }

  return prisma.salesChannel.update({
    where: { id: existing.id },
    data: {
      ...(dto.name !== undefined && { name: dto.name.trim() }),
      ...(normalizedCode !== undefined && { code: normalizedCode }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
    },
  });
};

export const deleteSalesChannel = async (
  user: TransactionUserContext | undefined,
  channelId: string,
) => {
  const access = await requireOrgAdminAccess(user);
  const existing = await prisma.salesChannel.findFirst({
    where: { id: channelId, organizationId: access.organizationId },
  });
  if (!existing) {
    throw new AppError("Channel penjualan tidak ditemukan", 404);
  }

  await prisma.salesChannel.delete({ where: { id: existing.id } });
};
