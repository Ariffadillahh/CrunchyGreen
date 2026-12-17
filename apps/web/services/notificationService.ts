import { axiosInstance } from "@/lib/axios";
import { NotificationItem } from "@/types/navigationTypes";

export interface RawLowStockNotification {
  id: string;
  type: "LOW_STOCK";
  branchId: string;
  branchName: string;
  productId: string;
  productName: string;
  sku: string;
  currentStock: number;
  threshold: number;
  isRead: boolean;
  updatedAt: string;
}

const formatRelativeTime = (isoDate: string): string => {
  const diffSeconds = Math.max(
    1,
    Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000),
  );

  if (diffSeconds < 60) return "Baru saja";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} menit lalu`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;
  return new Date(isoDate).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const mapRawToNotificationItem = (
  raw: RawLowStockNotification,
): NotificationItem => ({
  id: raw.id || `${raw.branchId}:${raw.productId}`,
  title: `Stok Menipis: ${raw.productName}`,
  description: `SKU ${raw.sku} tersisa ${raw.currentStock} unit (batas minimum ${raw.threshold} unit).`,
  time: formatRelativeTime(raw.updatedAt),
  isUnread: !raw.isRead,
  branchName: raw.branchName,
});

export const notificationService = {
  async getNotifications(branchId?: string): Promise<NotificationItem[]> {
    const response = await axiosInstance.get<{
      status: string;
      data: RawLowStockNotification[];
    }>("/notifications", {
      params: branchId ? { branchId } : undefined,
    });

    return (response.data.data || []).map(mapRawToNotificationItem);
  },

  async markSingleAsRead(productId: string, branchId?: string): Promise<void> {
    await axiosInstance.patch(
      `/notifications/${productId}/read`,
      {},
      {
        params: branchId ? { branchId } : undefined,
      },
    );
  },

  async markAllAsRead(branchId?: string): Promise<void> {
    await axiosInstance.patch(
      "/notifications/read-all",
      {},
      {
        params: branchId ? { branchId } : undefined,
      },
    );
  },
};
