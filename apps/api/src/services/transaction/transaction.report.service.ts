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

  const discountMap = new Map<
    string,
    {
      name: string;
      type: "DISCOUNT" | "VOUCHER";
      discountType: "PERCENTAGE" | "FIXED_AMOUNT" | null;
      discountValue: number | null;
      count: number;
      totalAmount: number;
    }
  >();

  const taxMap = new Map<
    string,
    {
      name: string;
      rate: number;
      count: number;
      totalAmount: number;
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
    const txDirectDiscount = toNumber(tx.discountAmount);
    const txVoucherDiscount = toNumber(tx.voucherDiscountAmount);
    const txDiscount = roundMoney(txDirectDiscount + txVoucherDiscount);
    const txTax = toNumber(tx.taxAmount);
    const txTotal = toNumber(tx.totalAmount);
    const txRefunded = tx.refunds
      .filter((r) => r.status === RefundStatus.COMPLETED)
      .reduce((sum, r) => roundMoney(sum + toNumber(r.amount)), 0);

    if (txDirectDiscount > 0) {
      const dName = tx.discountName?.trim() || "Diskon Manual";
      const dKey = `DISCOUNT:${dName}`;
      const prevD = discountMap.get(dKey);
      if (prevD) {
        prevD.count += 1;
        prevD.totalAmount = roundMoney(prevD.totalAmount + txDirectDiscount);
      } else {
        discountMap.set(dKey, {
          name: dName,
          type: "DISCOUNT",
          discountType: tx.discount?.type ?? null,
          discountValue: tx.discount ? toNumber(tx.discount.value) : null,
          count: 1,
          totalAmount: txDirectDiscount,
        });
      }
    }

    if (txVoucherDiscount > 0) {
      const vLabel = tx.voucherCode?.trim()
        ? tx.voucherName?.trim()
          ? `${tx.voucherCode.trim()} (${tx.voucherName.trim()})`
          : tx.voucherCode.trim()
        : tx.voucherName?.trim() || "Voucher";
      const vKey = `VOUCHER:${vLabel}`;
      const prevV = discountMap.get(vKey);
      if (prevV) {
        prevV.count += 1;
        prevV.totalAmount = roundMoney(prevV.totalAmount + txVoucherDiscount);
      } else {
        discountMap.set(vKey, {
          name: vLabel,
          type: "VOUCHER",
          discountType: tx.voucher?.type ?? null,
          discountValue: tx.voucher ? toNumber(tx.voucher.value) : null,
          count: 1,
          totalAmount: txVoucherDiscount,
        });
      }
    }

    if (txTax > 0) {
      const tName = tx.taxName?.trim() || "Pajak";
      const tRate = toNumber(tx.taxRate);
      const tKey = `${tName}:${tRate}`;
      const prevT = taxMap.get(tKey);
      if (prevT) {
        prevT.count += 1;
        prevT.totalAmount = roundMoney(prevT.totalAmount + txTax);
      } else {
        taxMap.set(tKey, {
          name: tName,
          rate: tRate,
          count: 1,
          totalAmount: txTax,
        });
      }
    }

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
    byDiscount: Array.from(discountMap.values()).sort(
      (a, b) => b.totalAmount - a.totalAmount,
    ),
    byTax: Array.from(taxMap.values()).sort(
      (a, b) => b.totalAmount - a.totalAmount,
    ),
  };
};
