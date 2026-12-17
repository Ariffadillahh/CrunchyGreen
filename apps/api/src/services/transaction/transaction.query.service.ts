import { Prisma } from "@crunchygreen/database";
import { AppError } from "../../middlewares/errorHandlerMiddleware.js";
import * as transactionRepo from "../../repositories/transaction.repository.js";
import {
  GetRefundsQueryDTO,
  GetTransactionsQueryDTO,
} from "../../schema/transaction.schema.js";
import {
  TransactionUserContext,
  buildDateRangeFilter,
  resolveBranchId,
  resolveUserAccess,
  toNumber,
} from "./transaction.helpers.js";

export const getTransactions = async (
  user: TransactionUserContext | undefined,
  query: GetTransactionsQueryDTO,
) => {
  const access = await resolveUserAccess(user);
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));

  const where: Prisma.TransactionWhereInput = {
    organizationId: access.organizationId,
  };

  if (access.isOrgAdminOrOwner) {
    if (query.branchId) {
      where.branchId = query.branchId;
    }
  } else {
    where.branchId = await resolveBranchId(access, query.branchId);
  }

  if (query.status) {
    where.status = query.status;
  }

  if (query.createdById) {
    where.createdById = query.createdById;
  }

  if (query.paymentMethod) {
    where.payments = {
      some: { method: query.paymentMethod },
    };
  }

  if (query.salesChannelId) {
    where.salesChannelId = query.salesChannelId;
  }

  const dateFilter = buildDateRangeFilter(query.startDate, query.endDate);
  if (dateFilter) {
    where.createdAt = dateFilter;
  }

  if (query.search && query.search.trim() !== "") {
    const keyword = query.search.trim();
    where.OR = [
      { transactionNumber: { contains: keyword, mode: "insensitive" } },
      { salesChannelName: { contains: keyword, mode: "insensitive" } },
      { notes: { contains: keyword, mode: "insensitive" } },
      {
        items: {
          some: {
            OR: [
              { productName: { contains: keyword, mode: "insensitive" } },
              { productSku: { contains: keyword, mode: "insensitive" } },
            ],
          },
        },
      },
    ];
  }

  const { total, items } = await transactionRepo.findTransactionsPaginated(
    where,
    page,
    limit,
  );

  return {
    data: items,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const getRefunds = async (
  user: TransactionUserContext | undefined,
  query: GetRefundsQueryDTO,
) => {
  const access = await resolveUserAccess(user);
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 15));

  const transactionFilter: Prisma.TransactionWhereInput = {
    organizationId: access.organizationId,
  };

  if (access.isOrgAdminOrOwner) {
    if (query.branchId) {
      transactionFilter.branchId = query.branchId;
    }
  } else {
    transactionFilter.branchId = await resolveBranchId(access, query.branchId);
  }

  const baseWhere: Prisma.RefundWhereInput = {
    transaction: transactionFilter,
  };

  if (query.method) {
    baseWhere.method = query.method;
  }

  const dateFilter = buildDateRangeFilter(query.startDate, query.endDate);
  if (dateFilter) {
    baseWhere.createdAt = dateFilter;
  }

  if (query.search && query.search.trim() !== "") {
    const keyword = query.search.trim();
    baseWhere.OR = [
      { refundNumber: { contains: keyword, mode: "insensitive" } },
      { reason: { contains: keyword, mode: "insensitive" } },
      {
        transaction: {
          transactionNumber: { contains: keyword, mode: "insensitive" },
        },
      },
      {
        transaction: {
          createdBy: { name: { contains: keyword, mode: "insensitive" } },
        },
      },
    ];
  }

  const where: Prisma.RefundWhereInput = query.status
    ? { ...baseWhere, status: query.status }
    : baseWhere;

  const { total, items, summary } = await transactionRepo.findRefundsPaginated(
    where,
    baseWhere,
    page,
    limit,
  );

  return {
    data: items,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
    summary,
  };
};

export const getTransactionDetail = async (
  user: TransactionUserContext | undefined,
  id: string,
) => {
  const access = await resolveUserAccess(user);
  const transaction = await transactionRepo.findTransactionById(
    access.organizationId,
    id,
  );

  if (!transaction) {
    throw new AppError("Transaksi tidak ditemukan", 404);
  }

  await resolveBranchId(access, transaction.branchId);
  return transaction;
};

export const getTransactionReceipt = async (
  user: TransactionUserContext | undefined,
  id: string,
) => {
  const tx = await getTransactionDetail(user, id);

  return {
    receiptNumber: tx.transactionNumber,
    transactionId: tx.id,
    status: tx.status,
    issuedAt: tx.completedAt || tx.createdAt,
    createdAt: tx.createdAt,
    organization: tx.organization,
    branch: tx.branch,
    cashier: {
      id: tx.createdBy.id,
      name: tx.createdBy.name,
    },
    channel: tx.salesChannelName || tx.salesChannel?.name
      ? {
          id: tx.salesChannelId,
          name: tx.salesChannelName || tx.salesChannel?.name || "",
          code: tx.salesChannel?.code || null,
        }
      : null,
    items: tx.items.map((item) => ({
      productName: item.productName,
      productSku: item.productSku,
      price: toNumber(item.price),
      quantity: item.quantity,
      subtotal: toNumber(item.subtotal),
    })),
    summary: {
      subtotal: toNumber(tx.subtotal),
      discountName: tx.discountName,
      discountAmount: toNumber(tx.discountAmount),
      voucherCode: tx.voucherCode,
      voucherName: tx.voucherName,
      voucherDiscountAmount: toNumber(tx.voucherDiscountAmount),
      taxName: tx.taxName,
      taxRate: tx.taxRate ? toNumber(tx.taxRate) : null,
      taxAmount: toNumber(tx.taxAmount),
      totalAmount: toNumber(tx.totalAmount),
      paidAmount: toNumber(tx.paidAmount),
      changeAmount: toNumber(tx.changeAmount),
    },
    payments: tx.payments.map((p) => ({
      id: p.id,
      method: p.method,
      status: p.status,
      amount: toNumber(p.amount),
      reference: p.reference,
      paidAt: p.paidAt,
    })),
    notes: tx.notes,
  };
};
