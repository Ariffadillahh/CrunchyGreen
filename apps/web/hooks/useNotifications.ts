"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import toast from "react-hot-toast";
import { NotificationItem } from "@/types/navigationTypes";
import {
  notificationService,
  mapRawToNotificationItem,
  RawLowStockNotification,
} from "@/services/notificationService";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

interface StreamEventPayload {
  event: "LOW_STOCK_ALERT" | "LOW_STOCK_RESOLVED";
  data?: RawLowStockNotification;
  productId?: string;
}

export function useNotifications(enabled = true, branchId?: string) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const fetchNotifications = useCallback(async () => {
    if (!enabled) return;
    setIsLoading(true);
    try {
      const items = await notificationService.getNotifications(branchId);
      setNotifications(items);
    } catch (error) {
      console.error("Gagal memuat notifikasi:", error);
    } finally {
      setIsLoading(false);
    }
  }, [enabled, branchId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchNotifications();
    }, 0);

    return () => clearTimeout(timer);
  }, [fetchNotifications]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const abortController = new AbortController();
    let reconnectTimer: ReturnType<typeof setTimeout>;

    const connectStream = async () => {
      const token =
        localStorage.getItem("accessToken") ||
        sessionStorage.getItem("accessToken");
      if (!token) return;

      try {
        const streamUrl = branchId
          ? `${API_BASE_URL}/notifications/stream?branchId=${encodeURIComponent(branchId)}`
          : `${API_BASE_URL}/notifications/stream`;

        const response = await fetch(streamUrl, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "text/event-stream",
          },
          credentials: "include",
          signal: abortController.signal,
        });

        if (!response.ok || !response.body) {
          throw new Error(`Stream gagal dengan status ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n\n");
          buffer = lines.pop() || "";

          for (const block of lines) {
            const dataLine = block
              .split("\n")
              .find((line) => line.startsWith("data: "));

            if (!dataLine) continue;

            try {
              const payload = JSON.parse(
                dataLine.replace(/^data:\s*/, ""),
              ) as StreamEventPayload;

              if (payload.event === "LOW_STOCK_ALERT" && payload.data) {
                const incoming = mapRawToNotificationItem(payload.data);

                setNotifications((prev) => {
                  const filtered = prev.filter(
                    (item) => item.id !== incoming.id,
                  );
                  return [incoming, ...filtered];
                });

                toast.error(
                  `${payload.data.productName} tersisa ${payload.data.currentStock} unit!`,
                  {
                    id: `low-stock-${payload.data.productId}`,
                    duration: 5000,
                  },
                );
              }

              if (payload.event === "LOW_STOCK_RESOLVED" && payload.productId) {
                setNotifications((prev) =>
                  prev.filter((item) => item.id !== payload.productId),
                );
              }
            } catch {}
          }
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          reconnectTimer = setTimeout(connectStream, 5000);
        }
      }
    };

    connectStream();

    return () => {
      abortController.abort();
      clearTimeout(reconnectTimer);
    };
  }, [enabled, branchId]);

  const handleMarkSingleAsRead = useCallback(
    async (id: string) => {
      setNotifications((prev) => prev.filter((item) => item.id !== id));

      try {
        await notificationService.markSingleAsRead(id, branchId);
      } catch {
        toast.error("Gagal memperbarui status notifikasi");
        fetchNotifications();
      }
    },
    [branchId, fetchNotifications],
  );

  const handleMarkAllAsRead = useCallback(async () => {
    setNotifications([]);

    try {
      await notificationService.markAllAsRead(branchId);
    } catch {
      toast.error("Gagal menandai semua notifikasi");
      fetchNotifications();
    }
  }, [branchId, fetchNotifications]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.isUnread).length,
    [notifications],
  );

  return {
    notifications,
    unreadCount,
    isLoading,
    refetch: fetchNotifications,
    handleMarkSingleAsRead,
    handleMarkAllAsRead,
  };
}
