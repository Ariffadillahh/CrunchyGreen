import { prisma } from "../lib/prisma.js";
import {
  TransactionStatus,
  RefundStatus,
  PaymentStatus,
} from "@crunchygreen/database";
import {
  CategorizeTransactionDTO,
  FinancialSummaryRequestDTO,
} from "../schema/ai.schema.js";

const AI_SERVICE_URL = (
  process.env.AI_SERVICE_URL || "http://127.0.0.1:7860"
).replace(/\/+$/, "");

const AI_SERVICE_API_KEY = process.env.AI_SERVICE_API_KEY || "";

export interface CategorizedItem {
  productId: string;
  productName: string;
  qty: number;
  unitPrice: number;
  subtotal: number;
}

export interface UnmatchedItem {
  name: string;
  qty: number;
}

export interface StockWarningItem {
  productId: string;
  productName: string;
  requestedQty: number;
  availableStock: number;
  message: string;
}

export interface CategorizeResult {
  type: "INCOME" | "EXPENSE";
  category: string;
  channel: "OFFLINE" | "SHOPEE" | "GRAB" | "WHATSAPP";
  paymentMethod: "CASH" | "QRIS" | "TRANSFER";
  totalAmount: number;
  items: CategorizedItem[];
  unmatchedItems: UnmatchedItem[];
  stockWarnings: StockWarningItem[];
}

export interface FinancialMetricsPayload {
  period: string;
  total_revenue: number;
  total_expense: number;
  net_profit: number;
  top_branch: string;
  best_selling_product: string;
  top_payment_method: string;
}

export interface FinancialSummaryResponse {
  metrics: FinancialMetricsPayload;
  summary: string;
  recommendation: string;
  providerUsed?: string | null;
}

export class AiServiceError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function extractFastApiError(detail: unknown, fallback: string): string {
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail)) {
    const msgs = detail
      .map((d: { msg?: string }) => d.msg)
      .filter(Boolean)
      .join(", ");
    if (msgs) return msgs;
  }
  return fallback;
}

export const categorizeTransaction = async (
  payload: CategorizeTransactionDTO,
): Promise<CategorizeResult> => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const response = await fetch(`${AI_SERVICE_URL}/api/v1/ai/categorize`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": AI_SERVICE_API_KEY,
      },
      body: JSON.stringify({
        branchId: payload.branchId,
        texts: [payload.text],
      }),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => null)) as {
      results?: CategorizeResult[];
      detail?: unknown;
    } | null;

    if (!response.ok || !data?.results?.[0]) {
      const detailMessage = extractFastApiError(
        data?.detail,
        "Gagal memproses kategorisasi transaksi pada AI Service",
      );
      throw new AiServiceError(response.status || 502, detailMessage);
    }

    const first = data.results[0];
    return {
      ...first,
      stockWarnings: Array.isArray(first.stockWarnings)
        ? first.stockWarnings
        : [],
    };
  } catch (error) {
    if (error instanceof AiServiceError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new AiServiceError(504, "Koneksi ke AI Service timeout");
    }
    throw new AiServiceError(503, "AI Service tidak dapat dihubungi");
  } finally {
    clearTimeout(timeout);
  }
};

export const generateFinancialSummary = async (
  organizationId: string,
  dto: FinancialSummaryRequestDTO,
): Promise<FinancialSummaryResponse> => {
  const startDate = new Date(Date.UTC(dto.year, dto.month - 1, 1, 0, 0, 0));
  const endDate = new Date(Date.UTC(dto.year, dto.month, 1, 0, 0, 0));
  const periodLabel = `${MONTH_NAMES_ID[dto.month - 1]} ${dto.year}`;

  const txWhere = {
    organizationId,
    ...(dto.branchId ? { branchId: dto.branchId } : {}),
    status: {
      in: [TransactionStatus.COMPLETED, TransactionStatus.PARTIALLY_REFUNDED],
    },
    createdAt: {
      gte: startDate,
      lt: endDate,
    },
  };

  const [
    revenueAgg,
    refundAgg,
    branchGroups,
    productGroups,
    paymentGroups,
    selectedBranch,
  ] = await Promise.all([
    prisma.transaction.aggregate({
      where: txWhere,
      _sum: { totalAmount: true },
    }),
    prisma.refund.aggregate({
      where: {
        status: RefundStatus.COMPLETED,
        createdAt: { gte: startDate, lt: endDate },
        transaction: {
          organizationId,
          ...(dto.branchId ? { branchId: dto.branchId } : {}),
        },
      },
      _sum: { amount: true },
    }),
    prisma.transaction.groupBy({
      by: ["branchId"],
      where: txWhere,
      _sum: { totalAmount: true },
      orderBy: { _sum: { totalAmount: "desc" } },
      take: 1,
    }),
    prisma.transactionItem.groupBy({
      by: ["productName"],
      where: { transaction: txWhere },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 1,
    }),
    prisma.payment.groupBy({
      by: ["method"],
      where: {
        status: PaymentStatus.SUCCESS,
        transaction: txWhere,
      },
      _count: { method: true },
      orderBy: { _count: { method: "desc" } },
      take: 1,
    }),
    dto.branchId
      ? prisma.branch.findUnique({
          where: { id: dto.branchId },
          select: { name: true },
        })
      : Promise.resolve(null),
  ]);

  const totalRevenue = Math.round(Number(revenueAgg._sum.totalAmount ?? 0));
  const totalExpense = Math.round(Number(refundAgg._sum.amount ?? 0));
  const netProfit = totalRevenue - totalExpense;

  let topBranchName = selectedBranch?.name || "Belum ada transaksi";
  if (!dto.branchId && branchGroups[0]?.branchId) {
    const branchRecord = await prisma.branch.findUnique({
      where: { id: branchGroups[0].branchId },
      select: { name: true },
    });
    topBranchName = branchRecord?.name || "Cabang Utama";
  }

  const bestSellingProduct =
    productGroups[0]?.productName || "Belum ada produk terjual";
  const topPaymentMethod = paymentGroups[0]?.method || "CASH";

  const metricsPayload: FinancialMetricsPayload = {
    period: periodLabel,
    total_revenue: totalRevenue,
    total_expense: totalExpense,
    net_profit: netProfit,
    top_branch: topBranchName,
    best_selling_product: bestSellingProduct,
    top_payment_method: topPaymentMethod,
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  try {
    const response = await fetch(
      `${AI_SERVICE_URL}/api/v1/ai/financial-summary`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": AI_SERVICE_API_KEY,
        },
        body: JSON.stringify(metricsPayload),
        signal: controller.signal,
      },
    );

    const data = (await response.json().catch(() => null)) as {
      summary?: string;
      recommendation?: string;
      detail?: unknown;
    } | null;

    if (!response.ok || !data?.summary || !data?.recommendation) {
      const detailMessage = extractFastApiError(
        data?.detail,
        "Gagal menghasilkan ringkasan keuangan pada AI Service",
      );
      throw new AiServiceError(response.status || 502, detailMessage);
    }

    return {
      metrics: metricsPayload,
      summary: data.summary,
      recommendation: data.recommendation,
      providerUsed: response.headers.get("X-LLM-Provider-Used"),
    };
  } catch (error) {
    if (error instanceof AiServiceError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new AiServiceError(504, "Koneksi ke AI Service timeout");
    }
    throw new AiServiceError(503, "AI Service tidak dapat dihubungi");
  } finally {
    clearTimeout(timeout);
  }
};
