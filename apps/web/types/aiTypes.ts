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

export interface CategorizeTransactionPayload {
  branchId: string;
  text: string;
}

export interface CategorizeTransactionResult {
  type: "INCOME" | "EXPENSE";
  category: string;
  channel: "OFFLINE" | "SHOPEE" | "GRAB" | "WHATSAPP";
  paymentMethod: "CASH" | "QRIS" | "TRANSFER";
  totalAmount: number;
  items: CategorizedItem[];
  unmatchedItems: UnmatchedItem[];
  stockWarnings?: StockWarningItem[];
}

export interface FinancialSummaryPayload {
  month: number;
  year: number;
  branchId?: string;
}

export interface FinancialMetricsData {
  period: string;
  total_revenue: number;
  total_expense: number;
  net_profit: number;
  top_branch: string;
  best_selling_product: string;
  top_payment_method: string;
}

export interface FinancialSummaryResult {
  metrics: FinancialMetricsData;
  summary: string;
  recommendation: string;
  providerUsed?: string | null;
}
