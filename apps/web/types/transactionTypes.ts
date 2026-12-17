export type TransactionStatus =
  | "PENDING"
  | "COMPLETED"
  | "CANCELLED"
  | "PARTIALLY_REFUNDED"
  | "REFUNDED";

export type PaymentMethod = "CASH" | "QRIS" | "TRANSFER";

export type PaymentStatus =
  | "PENDING"
  | "SUCCESS"
  | "FAILED"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED";

export type RefundMethod = "CASH" | "QRIS" | "TRANSFER";

export type RefundStatus = "PENDING" | "APPROVED" | "REJECTED" | "COMPLETED";

export type DiscountType = "PERCENTAGE" | "FIXED_AMOUNT";

export interface PosBranchOption {
  id: string;
  name: string;
  code: string;
  address?: string | null;
  phone?: string | null;
}

export interface PosDiscountOption {
  id: string;
  name: string;
  type: DiscountType;
  value: number;
  startsAt?: string | null;
  endsAt?: string | null;
}

export interface PosTaxOption {
  id: string;
  name: string;
  rate: number;
}

export interface PosSalesChannelOption {
  id: string;
  name: string;
  code: string;
}

export interface SalesChannelRecord {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
}

export interface CreateSalesChannelPayload {
  name: string;
  code: string;
  isActive?: boolean;
}

export interface DiscountRecord {
  id: string;
  name: string;
  type: DiscountType;
  value: number;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
}

export interface TaxRecord {
  id: string;
  name: string;
  rate: number;
  isActive: boolean;
}

export interface VoucherRecord {
  id: string;
  code: string;
  name: string | null;
  type: DiscountType;
  value: number;
  minimumPurchase: number | null;
  maxDiscountAmount: number | null;
  usageLimit: number | null;
  usedCount: number;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
}

export interface PromotionsResponse {
  discounts: DiscountRecord[];
  taxes: TaxRecord[];
  vouchers: VoucherRecord[];
  channels: SalesChannelRecord[];
}

export interface CreateDiscountPayload {
  name: string;
  type: DiscountType;
  value: number;
  isActive?: boolean;
}

export interface CreateTaxPayload {
  name: string;
  rate: number;
  isActive?: boolean;
}

export interface CreateVoucherPayload {
  code: string;
  name?: string | null;
  type: DiscountType;
  value: number;
  minimumPurchase?: number | null;
  maxDiscountAmount?: number | null;
  usageLimit?: number | null;
  isActive?: boolean;
}

export interface PosOptionsResponse {
  branches: PosBranchOption[];
  channels: PosSalesChannelOption[];
  discounts: PosDiscountOption[];
  taxes: PosTaxOption[];
}

export interface ValidatedVoucher {
  id: string;
  code: string;
  name: string | null;
  type: DiscountType;
  value: number;
  minimumPurchase: number | null;
  maxDiscountAmount: number | null;
  discountAmount: number;
}

export interface TransactionItemRecord {
  id: string;
  transactionId: string;
  productId: string | null;
  productName: string;
  productSku: string;
  price: number | string;
  quantity: number;
  subtotal: number | string;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  transactionId?: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number | string;
  reference: string | null;
  paidAt: string | null;
  createdAt?: string;
}

export interface RefundRecord {
  id: string;
  transactionId?: string;
  refundNumber: string;
  amount: number | string;
  method: RefundMethod;
  status: RefundStatus;
  reason?: string | null;
  processedAt: string | null;
  createdAt?: string;
}

export interface TransactionListItem {
  id: string;
  organizationId: string;
  branchId: string;
  createdById: string;
  transactionNumber: string;
  status: TransactionStatus;
  subtotal: number | string;
  discountAmount: number | string;
  voucherDiscountAmount: number | string;
  taxAmount: number | string;
  totalAmount: number | string;
  paidAmount: number | string;
  changeAmount: number | string;
  discountName: string | null;
  taxName: string | null;
  taxRate: number | string | null;
  voucherCode: string | null;
  voucherName: string | null;
  salesChannelId?: string | null;
  salesChannelName?: string | null;
  salesChannel?: {
    id: string;
    name: string;
    code: string;
  } | null;
  notes: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  branch: {
    id: string;
    name: string;
    code: string;
  };
  createdBy: {
    id: string;
    name: string;
    email: string;
  };
  payments: PaymentRecord[];
  refunds: RefundRecord[];
  _count?: {
    items: number;
  };
}

export interface TransactionDetail extends TransactionListItem {
  organization: {
    id: string;
    name: string;
    slug: string;
  };
  branch: {
    id: string;
    name: string;
    code: string;
    address: string | null;
    phone: string | null;
  };
  items: TransactionItemRecord[];
}

export interface PaginatedTransactionsResponse {
  data: TransactionListItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface RefundListItem extends RefundRecord {
  transactionId: string;
  createdAt: string;
  transaction: {
    id: string;
    transactionNumber: string;
    status: TransactionStatus;
    totalAmount: number | string;
    createdAt: string;
    branch: {
      id: string;
      name: string;
      code: string;
    };
    createdBy: {
      id: string;
      name: string;
      email: string;
    };
  };
}

export interface RefundStatusSummary {
  pending: number;
  approved: number;
  completed: number;
  rejected: number;
  total: number;
}

export interface GetRefundsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: RefundStatus | "";
  method?: RefundMethod | "";
  branchId?: string;
  startDate?: string;
  endDate?: string;
}

export interface PaginatedRefundsResponse {
  data: RefundListItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  summary: RefundStatusSummary;
}

export interface ReceiptData {
  receiptNumber: string;
  transactionId: string;
  status: TransactionStatus;
  issuedAt: string;
  createdAt: string;
  organization: {
    id: string;
    name: string;
    slug: string;
  };
  branch: {
    id: string;
    name: string;
    code: string;
    address: string | null;
    phone: string | null;
  };
  cashier: {
    id: string;
    name: string;
  };
  channel?: {
    id: string | null;
    name: string;
    code: string | null;
  } | null;
  items: Array<{
    productName: string;
    productSku: string;
    price: number;
    quantity: number;
    subtotal: number;
  }>;
  summary: {
    subtotal: number;
    discountName: string | null;
    discountAmount: number;
    voucherCode: string | null;
    voucherName: string | null;
    voucherDiscountAmount: number;
    taxName: string | null;
    taxRate: number | null;
    taxAmount: number;
    totalAmount: number;
    paidAmount: number;
    changeAmount: number;
  };
  payments: Array<{
    id: string;
    method: PaymentMethod;
    status: PaymentStatus;
    amount: number;
    reference: string | null;
    paidAt: string | null;
  }>;
  notes: string | null;
}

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
  byPaymentMethod: Array<{
    method: PaymentMethod;
    count: number;
    amount: number;
  }>;
  byChannel?: Array<{
    channelId: string | null;
    channelName: string;
    channelCode: string | null;
    count: number;
    revenue: number;
    refunded: number;
    netSales: number;
  }>;
  dailyTrend: Array<{
    date: string;
    transactions: number;
    revenue: number;
    refunded: number;
    netSales: number;
  }>;
  topProducts: Array<{
    productId: string | null;
    productName: string;
    productSku: string;
    quantity: number;
    revenue: number;
  }>;
  byDiscount?: Array<{
    name: string;
    type: "DISCOUNT" | "VOUCHER";
    discountType?: "PERCENTAGE" | "FIXED_AMOUNT" | null;
    discountValue?: number | null;
    count: number;
    totalAmount: number;
  }>;
  byTax?: Array<{
    name: string;
    rate: number;
    count: number;
    totalAmount: number;
  }>;
}

export interface CreateTransactionPayload {
  branchId?: string;
  items: Array<{
    productId: string;
    quantity: number;
  }>;
  salesChannelId: string;
  discountId?: string | null;
  taxId?: string | null;
  voucherCode?: string | null;
  notes?: string | null;
  payments?: Array<{
    method: PaymentMethod;
    amount: number;
    reference?: string | null;
    status?: "PENDING" | "SUCCESS";
  }>;
}

export interface AddPaymentPayload {
  method: PaymentMethod;
  amount: number;
  reference?: string | null;
  status?: "PENDING" | "SUCCESS" | "FAILED";
}

export interface UpdatePaymentStatusPayload {
  status: "PENDING" | "SUCCESS" | "FAILED";
  reference?: string | null;
}

export interface CancelTransactionPayload {
  reason?: string;
  restoreStock?: boolean;
}

export interface CreateRefundPayload {
  amount: number;
  method: RefundMethod;
  reason?: string;
  autoComplete?: boolean;
}

export interface UpdateRefundStatusPayload {
  status: "APPROVED" | "REJECTED" | "COMPLETED";
  reason?: string;
}

export interface GetTransactionsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: TransactionStatus | "";
  branchId?: string;
  paymentMethod?: PaymentMethod | "";
  salesChannelId?: string;
  startDate?: string;
  endDate?: string;
}

export interface GetSalesReportParams {
  branchId?: string;
  salesChannelId?: string;
  startDate?: string;
  endDate?: string;
}

export function formatRupiah(amount: number | string | null | undefined) {
  const numeric = Number(amount ?? 0);
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(numeric) ? numeric : 0);
}

export function formatDateTime(dateStr: string | null | undefined) {
  if (!dateStr) return "-";
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export const TRANSACTION_STATUS_META: Record<
  TransactionStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: "Pending",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  COMPLETED: {
    label: "Selesai",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  CANCELLED: {
    label: "Dibatalkan",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
  PARTIALLY_REFUNDED: {
    label: "Refund Sebagian",
    className: "bg-orange-50 text-orange-700 border-orange-200",
  },
  REFUNDED: {
    label: "Direfund",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: "Menunggu",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  SUCCESS: {
    label: "Berhasil",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  FAILED: {
    label: "Gagal",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
  PARTIALLY_REFUNDED: {
    label: "Refund Sebagian",
    className: "bg-orange-50 text-orange-700 border-orange-200",
  },
  REFUNDED: {
    label: "Direfund",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

export const REFUND_STATUS_META: Record<
  RefundStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: "Menunggu",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  APPROVED: {
    label: "Disetujui",
    className: "bg-blue-50 text-blue-700 border-blue-200",
  },
  REJECTED: {
    label: "Ditolak",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
  COMPLETED: {
    label: "Selesai",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  CASH: "Tunai",
  QRIS: "QRIS",
  TRANSFER: "Transfer",
};

export interface BulkTransactionItemInput {
  productId: string;
  quantity: number;
}

export interface BulkTransactionPaymentInput {
  method: "CASH" | "QRIS" | "TRANSFER";
  amount: number;
  status?: "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED" | "PARTIALLY_REFUNDED";
  reference?: string | null;
}

export interface BulkTransactionEntryPayload {
  date?: string | null;
  items: BulkTransactionItemInput[];
  salesChannelId?: string | null;
  salesChannelCode?: string | null;
  discountId?: string | null;
  taxId?: string | null;
  voucherCode?: string | null;
  notes?: string | null;
  payments?: BulkTransactionPaymentInput[];
}

export interface BulkCreateTransactionsPayload {
  branchId: string;
  transactions: BulkTransactionEntryPayload[];
}

export interface BulkCreateTransactionsResponse {
  totalCreated: number;
  transactions: {
    id: string;
    transactionNumber: string;
    totalAmount: number;
    status: string;
    createdAt: string;
  }[];
}
