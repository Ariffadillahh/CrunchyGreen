import {
  PaymentMethod,
  PaymentStatus,
  Prisma,
  RefundStatus,
  TransactionStatus,
} from "@crunchygreen/database";
import { prisma } from "../../lib/prisma.js";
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

export interface ChannelReportItem {
  channelId: string | null;
  channelName: string;
  channelCode: string | null;
  count: number;
  revenue: number;
  refunded: number;
  netSales: number;
  averageOrderValue: number;
  revenueShare: number;
  orderShare: number;
}

const normalizeChannel = (
  rawName?: string | null,
  rawCode?: string | null,
): { displayName: string; code: string | null; key: string } => {
  const token = `${rawCode ?? ""} ${rawName ?? ""}`.trim().toUpperCase();

  if (token.includes("GRAB")) {
    const code = rawCode?.trim().toUpperCase() || "GRAB";
    return { displayName: "Grab", code, key: `channel:${code}` };
  }

  if (token.includes("SHOPEE")) {
    const code = rawCode?.trim().toUpperCase() || "SHOPEE";
    return { displayName: "Shopee", code, key: `channel:${code}` };
  }

  if (
    token.includes("OFFLINE") ||
    token.includes("DINE_IN") ||
    token.includes("DINE-IN") ||
    token.includes("TAKEAWAY") ||
    token.includes("POS")
  ) {
    const code = rawCode?.trim().toUpperCase() || "OFFLINE";
    return { displayName: "Offline", code, key: `channel:${code}` };
  }

  const cleanName = rawName?.trim() || "";
  const cleanCode = rawCode?.trim().toUpperCase() || null;

  if (cleanCode) {
    return {
      displayName: cleanName || cleanCode,
      code: cleanCode,
      key: `channel:${cleanCode}`,
    };
  }

  if (cleanName) {
    return {
      displayName: cleanName,
      code: null,
      key: `name:${cleanName.toLowerCase()}`,
    };
  }

  return {
    displayName: "Tanpa Channel",
    code: null,
    key: "channel:UNASSIGNED",
  };
};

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

  const [transactions, activeChannels] = await Promise.all([
    transactionRepo.findTransactionsForReport(where),
    prisma.salesChannel.findMany({
      where: {
        organizationId: access.organizationId,
        isActive: true,
        ...(query.salesChannelId ? { id: query.salesChannelId } : {}),
      },
      orderBy: { name: "asc" },
    }),
  ]);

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
    Omit<ChannelReportItem, "averageOrderValue" | "revenueShare" | "orderShare">
  >();

  for (const ch of activeChannels) {
    const norm = normalizeChannel(ch.name, ch.code);
    if (!channelMap.has(norm.key)) {
      channelMap.set(norm.key, {
        channelId: ch.id,
        channelName: norm.displayName,
        channelCode: norm.code,
        count: 0,
        revenue: 0,
        refunded: 0,
        netSales: 0,
      });
    }
  }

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

    const normChannel = normalizeChannel(
      tx.salesChannelName || tx.salesChannel?.name,
      tx.salesChannel?.code,
    );

    const chEntry = channelMap.get(normChannel.key) || {
      channelId: tx.salesChannelId,
      channelName: normChannel.displayName,
      channelCode: normChannel.code,
      count: 0,
      revenue: 0,
      refunded: 0,
      netSales: 0,
    };

    if (!chEntry.channelId && tx.salesChannelId) {
      chEntry.channelId = tx.salesChannelId;
    }

    chEntry.count += 1;
    chEntry.revenue = roundMoney(chEntry.revenue + txTotal);
    chEntry.refunded = roundMoney(chEntry.refunded + txRefunded);
    chEntry.netSales = roundMoney(chEntry.revenue - chEntry.refunded);
    channelMap.set(normChannel.key, chEntry);
  }

  const activeTransactionsCount = transactions.length - cancelledTransactions;
  const netSales = roundMoney(totalRevenue - totalRefunded);
  const averageOrderValue =
    activeTransactionsCount > 0
      ? roundMoney(totalRevenue / activeTransactionsCount)
      : 0;

  const byChannel: ChannelReportItem[] = Array.from(channelMap.values())
    .map((ch) => ({
      ...ch,
      averageOrderValue: ch.count > 0 ? roundMoney(ch.revenue / ch.count) : 0,
      revenueShare:
        totalRevenue > 0 ? roundMoney((ch.revenue / totalRevenue) * 100) : 0,
      orderShare:
        activeTransactionsCount > 0
          ? roundMoney((ch.count / activeTransactionsCount) * 100)
          : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue || b.count - a.count);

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
    byChannel,
    dailyTrend: Array.from(dailyMap.values()),
    topProducts,
  };
};