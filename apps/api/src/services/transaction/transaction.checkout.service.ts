import { randomInt, randomUUID } from "node:crypto";
import { prisma } from "../../lib/prisma.js";
import {
  PaymentMethod,
  PaymentStatus,
  ProductStatus,
  TransactionStatus,
} from "@crunchygreen/database";
import { AppError } from "../../middlewares/errorHandlerMiddleware.js";
import * as transactionRepo from "../../repositories/transaction.repository.js";
import {
  BulkCreateTransactionsDTO,
  CreateTransactionDTO,
} from "../../schema/transaction.schema.js";
import {
  TransactionUserContext,
  calculateDiscountValue,
  generateTransactionNumber,
  invalidateProductCache,
  resolveBranchId,
  resolveUserAccess,
  roundMoney,
  toNumber,
} from "./transaction.helpers.js";
import { handleBranchProductStockChange } from "../stockNotification.service.js";

export const createTransaction = async (
  user: TransactionUserContext | undefined,
  dto: CreateTransactionDTO,
) => {
  const access = await resolveUserAccess(user);
  const organizationId = access.organizationId;
  const branchId = await resolveBranchId(access, dto.branchId);

  const mergedItemsMap = new Map<string, number>();
  for (const item of dto.items) {
    mergedItemsMap.set(
      item.productId,
      (mergedItemsMap.get(item.productId) || 0) + item.quantity,
    );
  }
  const uniqueProductIds = Array.from(mergedItemsMap.keys());

  const created = await prisma.$transaction(async (tx) => {
    const branch = await tx.branch.findFirst({
      where: { id: branchId, organizationId, isActive: true },
      select: { id: true, code: true, name: true },
    });

    if (!branch) {
      throw new AppError("Cabang tidak ditemukan atau sedang tidak aktif", 404);
    }

    const salesChannel = await tx.salesChannel.findFirst({
      where: {
        id: dto.salesChannelId,
        organizationId,
        isActive: true,
      },
      select: { id: true, name: true, code: true },
    });

    if (!salesChannel) {
      throw new AppError(
        "Channel penjualan tidak ditemukan atau sedang tidak aktif",
        400,
      );
    }

    const branchProducts = await tx.branchProduct.findMany({
      where: {
        branchId,
        productId: { in: uniqueProductIds },
        product: { organizationId },
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
            status: true,
          },
        },
      },
    });

    const bpMap = new Map(branchProducts.map((bp) => [bp.productId, bp]));

    let subtotal = 0;
    const itemSnapshots: Array<{
      productId: string;
      productName: string;
      productSku: string;
      price: number;
      quantity: number;
      subtotal: number;
    }> = [];

    for (const [productId, quantity] of mergedItemsMap.entries()) {
      const bp = bpMap.get(productId);
      if (!bp) {
        throw new AppError(
          `Produk dengan ID ${productId} tidak tersedia di cabang ini`,
          400,
        );
      }
      if (bp.product.status !== ProductStatus.ACTIVE) {
        throw new AppError(
          `Produk "${bp.product.name}" sedang tidak aktif`,
          400,
        );
      }
      if (!bp.isAvailable) {
        throw new AppError(
          `Produk "${bp.product.name}" sedang tidak tersedia di cabang ini`,
          400,
        );
      }
      if (bp.stock < quantity) {
        throw new AppError(
          `Stok "${bp.product.name}" tidak mencukupi (tersedia: ${bp.stock}, diminta: ${quantity})`,
          400,
        );
      }

      const unitPrice = toNumber(bp.price);
      const itemSubtotal = roundMoney(unitPrice * quantity);
      subtotal = roundMoney(subtotal + itemSubtotal);

      itemSnapshots.push({
        productId: bp.product.id,
        productName: bp.product.name,
        productSku: bp.product.sku,
        price: unitPrice,
        quantity,
        subtotal: itemSubtotal,
      });
    }

    for (const item of itemSnapshots) {
      const updated = await tx.branchProduct.updateMany({
        where: {
          branchId,
          productId: item.productId,
          stock: { gte: item.quantity },
        },
        data: {
          stock: { decrement: item.quantity },
        },
      });

      if (updated.count === 0) {
        throw new AppError(
          `Stok "${item.productName}" tidak mencukupi saat checkout, silakan ulangi`,
          409,
        );
      }
    }

    const now = new Date();

    let discountId: string | null = null;
    let discountName: string | null = null;
    let discountAmount = 0;

    if (dto.discountId) {
      const discount = await tx.discount.findFirst({
        where: { id: dto.discountId, organizationId },
      });
      if (!discount || !discount.isActive) {
        throw new AppError("Diskon tidak ditemukan atau tidak aktif", 400);
      }
      if (discount.startsAt && discount.startsAt > now) {
        throw new AppError("Diskon belum mulai berlaku", 400);
      }
      if (discount.endsAt && discount.endsAt < now) {
        throw new AppError("Diskon sudah berakhir", 400);
      }

      discountId = discount.id;
      discountName = discount.name;
      discountAmount = calculateDiscountValue(
        discount.type,
        toNumber(discount.value),
        subtotal,
      );
    }

    let voucherId: string | null = null;
    let voucherCode: string | null = null;
    let voucherName: string | null = null;
    let voucherDiscountAmount = 0;

    if (dto.voucherCode && dto.voucherCode.trim() !== "") {
      const voucher = await tx.voucher.findFirst({
        where: {
          organizationId,
          code: { equals: dto.voucherCode.trim(), mode: "insensitive" },
        },
      });
      if (!voucher || !voucher.isActive) {
        throw new AppError("Voucher tidak ditemukan atau tidak aktif", 400);
      }
      if (voucher.startsAt && voucher.startsAt > now) {
        throw new AppError("Voucher belum mulai berlaku", 400);
      }
      if (voucher.endsAt && voucher.endsAt < now) {
        throw new AppError("Voucher sudah kedaluwarsa", 400);
      }

      const minPurchase = toNumber(voucher.minimumPurchase);
      if (minPurchase > 0 && subtotal < minPurchase) {
        throw new AppError(
          `Minimum pembelian untuk voucher "${voucher.code}" adalah Rp ${minPurchase.toLocaleString("id-ID")}`,
          400,
        );
      }

      if (voucher.usageLimit !== null) {
        const incremented = await tx.voucher.updateMany({
          where: {
            id: voucher.id,
            usedCount: { lt: voucher.usageLimit },
          },
          data: { usedCount: { increment: 1 } },
        });
        if (incremented.count === 0) {
          throw new AppError("Kuota penggunaan voucher sudah habis", 400);
        }
      } else {
        await tx.voucher.update({
          where: { id: voucher.id },
          data: { usedCount: { increment: 1 } },
        });
      }

      const remainingAfterDiscount = Math.max(0, subtotal - discountAmount);
      voucherId = voucher.id;
      voucherCode = voucher.code;
      voucherName = voucher.name;
      voucherDiscountAmount = calculateDiscountValue(
        voucher.type,
        toNumber(voucher.value),
        remainingAfterDiscount,
        voucher.maxDiscountAmount ? toNumber(voucher.maxDiscountAmount) : null,
      );
    }

    let taxId: string | null = null;
    let taxName: string | null = null;
    let taxRate: number | null = null;
    let taxAmount = 0;

    const taxableBase = roundMoney(
      Math.max(0, subtotal - discountAmount - voucherDiscountAmount),
    );

    if (dto.taxId) {
      const tax = await tx.tax.findFirst({
        where: { id: dto.taxId, organizationId },
      });
      if (!tax || !tax.isActive) {
        throw new AppError("Pajak tidak ditemukan atau tidak aktif", 400);
      }
      taxId = tax.id;
      taxName = tax.name;
      taxRate = toNumber(tax.rate);
      taxAmount = roundMoney((taxableBase * taxRate) / 100);
    }

    const totalAmount = roundMoney(taxableBase + taxAmount);

    const incomingPayments = dto.payments || [];
    let paidAmount = 0;
    let hasCashPayment = false;
    let totalSubmittedAmount = 0;

    for (const p of incomingPayments) {
      const amt = roundMoney(p.amount);
      totalSubmittedAmount = roundMoney(totalSubmittedAmount + amt);
      if (p.method === PaymentMethod.CASH) {
        hasCashPayment = true;
      }
      const pStatus = p.status ?? PaymentStatus.SUCCESS;
      if (pStatus === PaymentStatus.SUCCESS) {
        paidAmount = roundMoney(paidAmount + amt);
      }
    }

    if (!hasCashPayment && totalSubmittedAmount > totalAmount) {
      throw new AppError(
        "Nominal pembayaran non-tunai tidak boleh melebihi total tagihan",
        400,
      );
    }

    const isFullyPaid = paidAmount >= totalAmount;
    const changeAmount = isFullyPaid
      ? roundMoney(Math.max(0, paidAmount - totalAmount))
      : 0;
    const transactionStatus = isFullyPaid
      ? TransactionStatus.COMPLETED
      : TransactionStatus.PENDING;

    const transactionNumber = await generateTransactionNumber(
      tx,
      branch.id,
      branch.code,
    );

    return tx.transaction.create({
      data: {
        organizationId,
        branchId: branch.id,
        createdById: access.userId,
        transactionNumber,
        discountId,
        taxId,
        voucherId,
        salesChannelId: salesChannel.id,
        status: transactionStatus,
        subtotal,
        discountAmount,
        voucherDiscountAmount,
        taxAmount,
        totalAmount,
        paidAmount,
        changeAmount,
        discountName,
        taxName,
        taxRate,
        voucherCode,
        voucherName,
        salesChannelName: salesChannel.name,
        notes: dto.notes?.trim() || null,
        completedAt: isFullyPaid ? now : null,
        items: {
          create: itemSnapshots,
        },
        ...(incomingPayments.length > 0 && {
          payments: {
            create: incomingPayments.map((p) => {
              const pStatus = p.status ?? PaymentStatus.SUCCESS;
              return {
                method: p.method,
                status: pStatus,
                amount: roundMoney(p.amount),
                reference: p.reference?.trim() || null,
                paidAt: pStatus === PaymentStatus.SUCCESS ? now : null,
              };
            }),
          },
        }),
      },
      include: transactionRepo.transactionDetailInclude,
    });
  });

  await invalidateProductCache(organizationId);

  const updatedStocks = await prisma.branchProduct.findMany({
    where: {
      branchId,
      productId: { in: uniqueProductIds },
    },
    select: {
      productId: true,
      stock: true,
    },
  });

  await Promise.all(
    updatedStocks.map((item) =>
      handleBranchProductStockChange(branchId, item.productId, item.stock),
    ),
  );

  return created;
};

export const bulkCreateTransactions = async (
  user: TransactionUserContext | undefined,
  dto: BulkCreateTransactionsDTO,
) => {
  const access = await resolveUserAccess(user);
  const organizationId = access.organizationId;
  const branchId = await resolveBranchId(access, dto.branchId);

  const allProductIds = Array.from(
    new Set(
      dto.transactions.flatMap((t) => t.items.map((item) => item.productId)),
    ),
  );

  // 1. Validasi cabang, channel & ambil katalog produk cabang sebelum masuk transaksi DB
  const [branch, branchProducts, orgChannels] = await Promise.all([
    prisma.branch.findFirst({
      where: { id: branchId, organizationId, isActive: true },
      select: { id: true, code: true, name: true },
    }),
    prisma.branchProduct.findMany({
      where: {
        branchId,
        productId: { in: allProductIds },
        product: { organizationId },
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
            status: true,
          },
        },
      },
    }),
    prisma.salesChannel.findMany({
      where: { organizationId },
      select: { id: true, name: true, code: true, isActive: true },
    }),
  ]);

  if (!branch) {
    throw new AppError("Cabang tidak ditemukan atau sedang tidak aktif", 404);
  }

  const channelById = new Map(orgChannels.map((c) => [c.id, c]));
  const channelByCode = new Map(
    orgChannels.map((c) => [c.code.toUpperCase(), c]),
  );
  const channelByName = new Map(
    orgChannels.map((c) => [c.name.trim().toUpperCase(), c]),
  );
  const defaultOfflineChannel =
    channelByCode.get("OFFLINE") ||
    orgChannels.find((c) => c.isActive) ||
    orgChannels[0] ||
    null;

  const bpMap = new Map(branchProducts.map((bp) => [bp.productId, bp]));
  const cleanBranchCode = branch.code
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
  const todayPart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const usedNumbers = new Set<string>();

  const transactionsToInsert: Array<{
    id: string;
    organizationId: string;
    branchId: string;
    createdById: string;
    transactionNumber: string;
    salesChannelId: string | null;
    salesChannelName: string | null;
    status: TransactionStatus;
    subtotal: number;
    discountAmount: number;
    voucherDiscountAmount: number;
    taxAmount: number;
    totalAmount: number;
    paidAmount: number;
    changeAmount: number;
    notes: string | null;
    createdAt: Date;
    completedAt: Date | null;
  }> = [];

  const allItemsToInsert: Array<{
    transactionId: string;
    productId: string;
    productName: string;
    productSku: string;
    price: number;
    quantity: number;
    subtotal: number;
  }> = [];

  const allPaymentsToInsert: Array<{
    transactionId: string;
    method: PaymentMethod;
    status: PaymentStatus;
    amount: number;
    reference: string | null;
    paidAt: Date | null;
  }> = [];

  // 2. Siapkan seluruh payload & UUID di memori (0 query DB di dalam loop)
  for (let idx = 0; idx < dto.transactions.length; idx++) {
    const entry = dto.transactions[idx];

    const mergedItemsMap = new Map<string, number>();
    for (const item of entry.items) {
      mergedItemsMap.set(
        item.productId,
        (mergedItemsMap.get(item.productId) || 0) + item.quantity,
      );
    }

    let subtotal = 0;
    const pendingItems: Array<{
      productId: string;
      productName: string;
      productSku: string;
      price: number;
      quantity: number;
      subtotal: number;
    }> = [];

    for (const [productId, quantity] of mergedItemsMap.entries()) {
      const bp = bpMap.get(productId);
      if (!bp) {
        throw new AppError(
          `Baris #${idx + 1}: Produk dengan ID ${productId} tidak tersedia di cabang ini`,
          400,
        );
      }
      if (bp.product.status !== ProductStatus.ACTIVE) {
        throw new AppError(
          `Baris #${idx + 1}: Produk "${bp.product.name}" sedang tidak aktif`,
          400,
        );
      }

      const unitPrice = toNumber(bp.price);
      const itemSubtotal = roundMoney(unitPrice * quantity);
      subtotal = roundMoney(subtotal + itemSubtotal);

      pendingItems.push({
        productId: bp.product.id,
        productName: bp.product.name,
        productSku: bp.product.sku,
        price: unitPrice,
        quantity,
        subtotal: itemSubtotal,
      });
    }

    const parsedDate =
      entry.date && /^\d{4}-\d{2}-\d{2}$/.test(entry.date.trim())
        ? new Date(`${entry.date.trim()}T12:00:00+07:00`)
        : new Date();
    const txTimestamp = Number.isNaN(parsedDate.getTime())
      ? new Date()
      : parsedDate;

    const totalAmount = subtotal;
    const incomingPayments = entry.payments || [];
    let paidAmount = 0;
    let hasCashPayment = false;
    let totalSubmittedAmount = 0;

    for (const p of incomingPayments) {
      const amt = roundMoney(p.amount);
      totalSubmittedAmount = roundMoney(totalSubmittedAmount + amt);
      if (p.method === PaymentMethod.CASH) {
        hasCashPayment = true;
      }
      const pStatus = p.status ?? PaymentStatus.SUCCESS;
      if (pStatus === PaymentStatus.SUCCESS) {
        paidAmount = roundMoney(paidAmount + amt);
      }
    }

    if (!hasCashPayment && totalSubmittedAmount > totalAmount) {
      throw new AppError(
        `Baris #${idx + 1}: Nominal pembayaran non-tunai melebihi total tagihan`,
        400,
      );
    }

    const isFullyPaid = paidAmount >= totalAmount;
    const changeAmount = isFullyPaid
      ? roundMoney(Math.max(0, paidAmount - totalAmount))
      : 0;
    const transactionStatus = isFullyPaid
      ? TransactionStatus.COMPLETED
      : TransactionStatus.PENDING;

    let transactionNumber = "";
    do {
      const seq = randomInt(100000, 999999);
      transactionNumber = `TRX-${cleanBranchCode}-${todayPart}-${seq}`;
    } while (usedNumbers.has(transactionNumber));
    usedNumbers.add(transactionNumber);

    const transactionId = randomUUID();

    const rawChannelKey = (
      entry.salesChannelCode ||
      entry.channel ||
      ""
    )
      .trim()
      .toUpperCase();

    const resolvedChannel =
      (entry.salesChannelId ? channelById.get(entry.salesChannelId) : undefined) ||
      (rawChannelKey
        ? channelByCode.get(rawChannelKey) || channelByName.get(rawChannelKey)
        : undefined) ||
      defaultOfflineChannel;

    transactionsToInsert.push({
      id: transactionId,
      organizationId,
      branchId: branch.id,
      createdById: access.userId,
      transactionNumber,
      salesChannelId: resolvedChannel?.id ?? null,
      salesChannelName: resolvedChannel?.name ?? null,
      status: transactionStatus,
      subtotal,
      discountAmount: 0,
      voucherDiscountAmount: 0,
      taxAmount: 0,
      totalAmount,
      paidAmount,
      changeAmount,
      notes: entry.notes?.trim() || null,
      createdAt: txTimestamp,
      completedAt: isFullyPaid ? txTimestamp : null,
    });

    for (const item of pendingItems) {
      allItemsToInsert.push({
        transactionId,
        ...item,
      });
    }

    for (const p of incomingPayments) {
      const pStatus = p.status ?? PaymentStatus.SUCCESS;
      allPaymentsToInsert.push({
        transactionId,
        method: p.method,
        status: pStatus,
        amount: roundMoney(p.amount),
        reference: p.reference?.trim() || null,
        paidAt: pStatus === PaymentStatus.SUCCESS ? txTimestamp : null,
      });
    }
  }

  // 3. Eksekusi hanya 3 query batch di dalam $transaction
  await prisma.$transaction(
    async (tx) => {
      await tx.transaction.createMany({
        data: transactionsToInsert,
      });

      if (allItemsToInsert.length > 0) {
        await tx.transactionItem.createMany({
          data: allItemsToInsert,
        });
      }

      if (allPaymentsToInsert.length > 0) {
        await tx.payment.createMany({
          data: allPaymentsToInsert,
        });
      }
    },
    { timeout: 30_000 },
  );

  return {
    totalCreated: transactionsToInsert.length,
    transactions: transactionsToInsert.map((t) => ({
      id: t.id,
      transactionNumber: t.transactionNumber,
      salesChannelId: t.salesChannelId,
      salesChannelName: t.salesChannelName,
      totalAmount: t.totalAmount,
      status: t.status,
      createdAt: t.createdAt,
    })),
  };
};
