import * as axiosLib from "@/lib/axios";
import type { AxiosInstance } from "axios";

interface AxiosModuleExports {
  default?: AxiosInstance;
  api?: AxiosInstance;
  [key: string]: unknown;
}

const isAxiosInstance = (value: unknown): value is AxiosInstance => {
  return (
    (typeof value === "function" || typeof value === "object") &&
    value !== null &&
    "get" in value &&
    typeof (value as { get?: unknown }).get === "function"
  );
};

const typedAxiosLib = axiosLib as unknown as AxiosModuleExports;

const api: AxiosInstance = (() => {
  if (isAxiosInstance(typedAxiosLib.api)) return typedAxiosLib.api;
  if (isAxiosInstance(typedAxiosLib.default)) return typedAxiosLib.default;

  const found = Object.values(typedAxiosLib).find(isAxiosInstance);
  if (!found) {
    throw new Error("Axios instance not found in @/lib/axios");
  }
  return found;
})();

export type Channel = "Grab" | "Shopee" | "Offline" | (string & {});

export interface ChannelReportItem {
  channelId: string | null;
  channelName: Channel;
  channelCode: string | null;
  count: number;
  revenue: number;
  refunded: number;
  netSales: number;
  averageOrderValue: number;
  revenueShare: number;
  orderShare: number;
}

export interface PaymentReportItem {
  method: string;
  count: number;
  amount: number;
}

export interface DailyTrendItem {
  date: string;
  transactions: number;
  revenue: number;
  refunded: number;
  netSales: number;
}

export interface TopProductItem {
  productId: string | null;
  productName: string;
  productSku: string;
  quantity: number;
  revenue: number;
}

export type DiscountReportItem = {
  name: string;
  type: "DISCOUNT" | "VOUCHER";
  discountType?: "PERCENTAGE" | "FIXED_AMOUNT" | null;
  discountValue?: number | null;
  count: number;
  totalAmount: number;
};

export type TaxReportItem = {
  name: string;
  rate: number;
  count: number;
  totalAmount: number;
};

export interface SalesReportData {
  summary: {
    totalTransactions: number;
    completedTransactions: number;
    pendingTransactions: number;
    cancelledTransactions: number;
    refundedTransactions: number;
    grossSales: number;
    totalDiscount: number;
    totalTax: number;
    totalRevenue: number;
    totalRefunded: number;
    netSales: number;
    averageOrderValue: number;
    totalItemsSold: number;
  };
  byPaymentMethod: PaymentReportItem[];
  byChannel: ChannelReportItem[];
  dailyTrend: DailyTrendItem[];
  topProducts: TopProductItem[];
  byDiscount: DiscountReportItem[];
  byTax: TaxReportItem[];
}

export interface BranchOption {
  id: string;
  name: string;
}

export interface ChannelOption {
  id: string;
  name: Channel;
  code: string;
}

interface RawBranch {
  id: string;
  name: string;
}

interface RawChannel {
  id?: string;
  name?: string;
  code?: string;
}

interface ApiEnvelope<T> {
  data?: T;
}

interface PosOptionsPayload {
  salesChannels?: RawChannel[];
  data?: {
    salesChannels?: RawChannel[];
  };
}

interface RawSalesReportPayload {
  summary?: Partial<SalesReportData["summary"]>;
  byPaymentMethod?: PaymentReportItem[];
  byChannel?: ChannelReportItem[];
  dailyTrend?: DailyTrendItem[];
  topProducts?: TopProductItem[];
  byDiscount?: DiscountReportItem[];
  byTax?: TaxReportItem[];
}

export const TODAY = new Date().toISOString().slice(0, 10);

export const addDays = (s: string, n: number): string => {
  const d = new Date(s + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export const DEFAULT_CHANNELS: ChannelOption[] = [
  { id: "grab", name: "Grab", code: "GRAB" },
  { id: "shopee", name: "Shopee", code: "SHOPEE" },
  { id: "offline", name: "Offline", code: "OFFLINE" },
];

export async function fetchDashboardReport(params?: {
  branchId?: string;
  salesChannelId?: string;
  startDate?: string;
  endDate?: string;
}): Promise<SalesReportData> {
  const query: Record<string, string> = {};
  if (params?.branchId && params.branchId !== "All") {
    query.branchId = params.branchId;
  }
  if (params?.salesChannelId && params.salesChannelId !== "All") {
    query.salesChannelId = params.salesChannelId;
  }
  if (params?.startDate) query.startDate = params.startDate;
  if (params?.endDate) query.endDate = params.endDate;

  const res = await api.get<
    ApiEnvelope<RawSalesReportPayload> | RawSalesReportPayload
  >("/transactions/report", { params: query });

  const rawData = res.data;
  const payload: RawSalesReportPayload =
    rawData && typeof rawData === "object" && "data" in rawData && rawData.data
      ? rawData.data
      : (rawData as RawSalesReportPayload);

  return {
    summary: {
      totalTransactions: Number(payload?.summary?.totalTransactions ?? 0),
      completedTransactions: Number(
        payload?.summary?.completedTransactions ?? 0,
      ),
      pendingTransactions: Number(payload?.summary?.pendingTransactions ?? 0),
      cancelledTransactions: Number(
        payload?.summary?.cancelledTransactions ?? 0,
      ),
      refundedTransactions: Number(payload?.summary?.refundedTransactions ?? 0),
      grossSales: Number(payload?.summary?.grossSales ?? 0),
      totalDiscount: Number(payload?.summary?.totalDiscount ?? 0),
      totalTax: Number(payload?.summary?.totalTax ?? 0),
      totalRevenue: Number(payload?.summary?.totalRevenue ?? 0),
      totalRefunded: Number(payload?.summary?.totalRefunded ?? 0),
      netSales: Number(payload?.summary?.netSales ?? 0),
      averageOrderValue: Number(payload?.summary?.averageOrderValue ?? 0),
      totalItemsSold: Number(payload?.summary?.totalItemsSold ?? 0),
    },
    byPaymentMethod: Array.isArray(payload?.byPaymentMethod)
      ? payload.byPaymentMethod
      : [],
    byChannel: Array.isArray(payload?.byChannel) ? payload.byChannel : [],
    dailyTrend: Array.isArray(payload?.dailyTrend) ? payload.dailyTrend : [],
    topProducts: Array.isArray(payload?.topProducts) ? payload.topProducts : [],
    byDiscount: Array.isArray(payload?.byDiscount) ? payload.byDiscount : [],
    byTax: Array.isArray(payload?.byTax) ? payload.byTax : [],
  };
}

export async function fetchDashboardOptions(): Promise<{
  branches: BranchOption[];
  channels: ChannelOption[];
}> {
  const [branchRes, posRes] = await Promise.allSettled([
    api.get<ApiEnvelope<RawBranch[]> | RawBranch[]>("/branches"),
    api.get<PosOptionsPayload>("/transactions/pos-options"),
  ]);

  let rawBranches: RawBranch[] = [];
  if (branchRes.status === "fulfilled") {
    const body = branchRes.value.data;
    if (Array.isArray(body)) {
      rawBranches = body;
    } else if (body && Array.isArray(body.data)) {
      rawBranches = body.data;
    }
  }

  const branches: BranchOption[] = rawBranches.map((b) => ({
    id: b.id,
    name: b.name,
  }));

  const rawChannels: RawChannel[] =
    posRes.status === "fulfilled"
      ? (posRes.value.data?.data?.salesChannels ??
        posRes.value.data?.salesChannels ??
        [])
      : [];

  const chMap = new Map<string, ChannelOption>();
  DEFAULT_CHANNELS.forEach((c) => chMap.set(c.name, c));
  rawChannels.forEach((c) => {
    const name = String(c.name || c.code || "Offline").trim();
    chMap.set(name, {
      id: c.id || name.toLowerCase(),
      name,
      code: String(c.code || name).toUpperCase(),
    });
  });

  return {
    branches,
    channels: Array.from(chMap.values()),
  };
}
