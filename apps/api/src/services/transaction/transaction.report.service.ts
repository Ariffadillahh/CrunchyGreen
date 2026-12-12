import {
  PaymentMethod,
  PaymentStatus,
  Prisma,
  RefundStatus,
  TransactionStatus,
} from "@crunchygreen/database";
import * as transactionRepo from "../../repositories/transaction.repository.js";
import { GetSalesReportQueryDTO } from "../../schema/transaction.schema.js";
import {
  TransactionUserContext,
  buildDateRangeFilter,
  resolveBranchId,
  resolveUserAccess,
  roundMoney,
  toNumber,
} from "./transaction.helpers.js";

export const getSalesReport = async (
  user: TransactionUserContext | undefined,
  query: GetSalesReportQueryDTO,
) => {
  const access = await resolveUserAccess(user);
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

  if (query.salesChannelId) {
    where.salesChannelId = query.salesChannelId;
  }

  const dateFilter = buildDateRangeFilter(query.startDate, query.endDate);
  if (dateFilter) {
    where.createdAt = dateFilter;
  }

  const transactions = await transactionRepo.findTransactionsForReport(where);

  let completedTransactions = 0;
  let pendingTransactions = 0;
  let cancelledTransactions = 0;
  let refundedTransactions = 0;
  let grossSales = 0;
  let totalDiscount = 0;
  let totalTax = 0;
  let totalRevenue = 0;
  let totalRefunded = 0;
  let totalItemsSold = 0;

  const paymentMap = new Map<
    PaymentMethod,
    { method: PaymentMethod; count: number; amount: number }
  >([
    [PaymentMethod.CASH, { method: PaymentMethod.CASH, count: 0, amount: 0 }],
    [PaymentMethod.QRIS, { method: PaymentMethod.QRIS, count: 0, amount: 0 }],
    [
      PaymentMethod.TRANSFER,
      { method: PaymentMethod.TRANSFER, count: 0, amount: 0 },
    ],
  ]);

  const dailyMap = new Map<
    string,
    {
      date: string;
      transactions: number;
      revenue: number;
      refunded: number;
      netSales: number;
    }
  >();

  const productMap = new Map<
    string,
    {
      productId: string | null;
      productName: string;
      productSku: string;
      quantity: number;
      revenue: number;
    }
  >();

  const channelMap = new Map<
    string,
    {
      channelId: string | null;
      channelName: string;
      channelCode: string | null;
      count: number;
      revenue: number;
      refunded: number;
      netSales: number;
    }
  >();

  for (const tx of transactions) {
    if (tx.status === TransactionStatus.COMPLETED) completedTransactions++;
    else if (tx.status === TransactionStatus.PENDING) pendingTransactions++;
    else if (tx.status === TransactionStatus.CANCELLED) cancelledTransactions++;
    else if (
      tx.status === TransactionStatus.REFUNDED ||
      tx.status === TransactionStatus.PARTIALLY_REFUNDED
    ) {
      refundedTransactions++;
    }

    if (tx.status === TransactionStatus.CANCELLED) {
      continue;
    }

    const txSubtotal = toNumber(tx.subtotal);
    const txDiscount = roundMoney(
      toNumber(tx.discountAmount) + toNumber(tx.voucherDiscountAmount),
    );
    const txTax = toNumber(tx.taxAmount);
    const txTotal = toNumber(tx.totalAmount);
    const txRefunded = tx.refunds
      .filter((r) => r.status === RefundStatus.COMPLETED)
      .reduce((sum, r) => roundMoney(sum + toNumber(r.amount)), 0);

    grossSales = roundMoney(grossSales + txSubtotal);
    totalDiscount = roundMoney(totalDiscount + txDiscount);
    totalTax = roundMoney(totalTax + txTax);
    totalRevenue = roundMoney(totalRevenue + txTotal);
    totalRefunded = roundMoney(totalRefunded + txRefunded);

    for (const item of tx.items) {
      totalItemsSold += item.quantity;
      const key = item.productId || item.productSku;
      const prev = productMap.get(key);
      const itemRev = toNumber(item.subtotal);
      if (prev) {
        prev.quantity += item.quantity;
        prev.revenue = roundMoney(prev.revenue + itemRev);
      } else {
        productMap.set(key, {
          productId: item.productId,
          productName: item.productName,
          productSku: item.productSku,
          quantity: item.quantity,
          revenue: itemRev,
        });
      }
    }

    for (const p of tx.payments) {
      if (
        p.status === PaymentStatus.SUCCESS ||
        p.status === PaymentStatus.PARTIALLY_REFUNDED ||
        p.status === PaymentStatus.REFUNDED
      ) {
        const entry = paymentMap.get(p.method);
        if (entry) {
          entry.count += 1;
          entry.amount = roundMoney(entry.amount + toNumber(p.amount));
        }
      }
    }

    const dateKey = tx.createdAt.toISOString().slice(0, 10);
    const day = dailyMap.get(dateKey) || {
      date: dateKey,
      transactions: 0,
      revenue: 0,
      refunded: 0,
      netSales: 0,
    };
    day.transactions += 1;
    day.revenue = roundMoney(day.revenue + txTotal);
    day.refunded = roundMoney(day.refunded + txRefunded);
    day.netSales = roundMoney(day.revenue - day.refunded);
    dailyMap.set(dateKey, day);

    const chName =
      tx.salesChannelName || tx.salesChannel?.name || "Tanpa Channel";
    const chKey = tx.salesChannelId || chName;
    const chEntry = channelMap.get(chKey) || {
      channelId: tx.salesChannelId,
      channelName: chName,
      channelCode: tx.salesChannel?.code ?? null,
      count: 0,
      revenue: 0,
      refunded: 0,
      netSales: 0,
    };
    chEntry.count += 1;
    chEntry.revenue = roundMoney(chEntry.revenue + txTotal);
    chEntry.refunded = roundMoney(chEntry.refunded + txRefunded);
    chEntry.netSales = roundMoney(chEntry.revenue - chEntry.refunded);
    channelMap.set(chKey, chEntry);
  }

  const activeTransactionsCount = transactions.length - cancelledTransactions;
  const netSales = roundMoney(totalRevenue - totalRefunded);
  const averageOrderValue =
    activeTransactionsCount > 0
      ? roundMoney(totalRevenue / activeTransactionsCount)
      : 0;

  const topProducts = Array.from(productMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  return {
    summary: {
      totalTransactions: transactions.length,
      completedTransactions,
      pendingTransactions,
      cancelledTransactions,
      refundedTransactions,
      grossSales,
      totalDiscount,
      totalTax,
      totalRevenue,
      totalRefunded,
      netSales,
      averageOrderValue,
      totalItemsSold,
    },
    byPaymentMethod: Array.from(paymentMap.values()),
    byChannel: Array.from(channelMap.values()).sort(
      (a, b) => b.revenue - a.revenue,
    ),
    dailyTrend: Array.from(dailyMap.values()),
    topProducts,
  };
};
