import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../middlewares/errorHandlerMiddleware.js";
import * as transactionRepo from "../../repositories/transaction.repository.js";
import { GetTransactionsQueryDTO } from "../../schema/transaction.schema.js";
import {
  TransactionUserContext,
  buildDateRangeFilter,
  isOrgAdminOrOwner,
  resolveBranchId,
  resolveOrganizationId,
  toNumber,
} from "./transaction.helpers.js";

export const getTransactions = async (
  user: TransactionUserContext | undefined,
  query: GetTransactionsQueryDTO,
) => {
  const organizationId = await resolveOrganizationId(user);
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));

  const where: Prisma.TransactionWhereInput = { organizationId };

  if (isOrgAdminOrOwner(user)) {
    if (query.branchId) {
      where.branchId = query.branchId;
    }
  } else {
    where.branchId = await resolveBranchId(user, organizationId, query.branchId);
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

  const dateFilter = buildDateRangeFilter(query.startDate, query.endDate);
  if (dateFilter) {
    where.createdAt = dateFilter;
  }

  if (query.search && query.search.trim() !== "") {
    const keyword = query.search.trim();
    where.OR = [
      { transactionNumber: { contains: keyword, mode: "insensitive" } },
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

export const getTransactionDetail = async (
  user: TransactionUserContext | undefined,
  id: string,
) => {
  const organizationId = await resolveOrganizationId(user);
  const transaction = await transactionRepo.findTransactionById(
    organizationId,
    id,
  );

  if (!transaction) {
    throw new AppError("Transaksi tidak ditemukan", 404);
  }

  await resolveBranchId(user, organizationId, transaction.branchId);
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
