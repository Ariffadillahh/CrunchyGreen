export interface CategorizedTransactionItem {
  productId: string;
  productName: string;
  qty: number;
  unitPrice: number;
  subtotal: number;
}

export interface UnmatchedTransactionItem {
  name: string;
  qty: number;
}

export interface CategorizeTransactionResult {
  type: "INCOME" | "EXPENSE";
  category: string;
  channel: "OFFLINE" | "SHOPEE" | "GRAB" | "WHATSAPP";
  paymentMethod: "CASH" | "QRIS" | "TRANSFER";
  totalAmount: number;
  items: CategorizedTransactionItem[];
  unmatchedItems: UnmatchedTransactionItem[];
}

export interface CategorizeTransactionPayload {
  branchId: string;
  text: string;
}
