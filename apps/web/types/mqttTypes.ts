import { RawLowStockNotification } from "@/services/notificationService";

export interface RawRefundNotification {
  id: string;
  branchId: string;
  transactionId: string;
  refundId: string;
  refundNumber: string;
  amount: number;
  method: string;
  status: "PENDING" | "COMPLETED" | "REJECTED";
  reason?: string | null;
  createdAt: string;
  branchName?: string;
}

export type NotificationEventPayload =
  | {
      event: "LOW_STOCK_ALERT";
      data: RawLowStockNotification;
    }
  | {
      event: "LOW_STOCK_RESOLVED";
      branchId: string;
      productId: string;
    }
  | {
      event: "REFUND_CREATED";
      data: RawRefundNotification;
    };

export interface StockUpdatedPayload {
  event: "STOCK_UPDATED";
  branchId: string;
  productId: string;
  currentStock: number;
  updatedAt: string;
}
