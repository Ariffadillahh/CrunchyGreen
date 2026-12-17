"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import toast from "react-hot-toast";
import { NotificationItem } from "@/types/navigationTypes";
import { NotificationEventPayload } from "@/types/mqttTypes";
import { notificationService } from "@/services/notificationService";
import { useMqtt } from "@/providers/MqttProvider";
import { handleNotificationEvent } from "@/lib/mqttHandlers";

export function useNotifications(
  enabled = true,
  branchId?: string,
  organizationId?: string,
) {
  const { branchId: ctxBranchId, subscribe } = useMqtt();
  const effectiveBranchId = branchId || ctxBranchId;

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const fetchNotifications = useCallback(async () => {
    if (!enabled) return;
    setIsLoading(true);
    try {
      const items =
        await notificationService.getNotifications(effectiveBranchId);

      setNotifications(items);
    } catch (error) {
      console.error("[NOTIF API] Gagal memuat notifikasi:", error);
    } finally {
      setIsLoading(false);
    }
  }, [enabled, effectiveBranchId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchNotifications();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchNotifications]);

  useEffect(() => {
    if (!enabled) return;

    const unsubs: Array<() => void> = [];

    if (organizationId) {
      const orgNotifTopic = `organizations/${organizationId}/notifications`;

      unsubs.push(
        subscribe(orgNotifTopic, (_topic, rawPayload) => {
          const payload = rawPayload as NotificationEventPayload & {
            data?: { branchId?: string };
            branchId?: string;
          };
          const eventBranchId =
            payload.data?.branchId ||
            payload.branchId ||
            effectiveBranchId ||
            "";

          handleNotificationEvent(rawPayload as NotificationEventPayload, {
            branchId: eventBranchId,
            setNotifications,
          });
        }),
      );
    }

    if (effectiveBranchId) {
      const notifTopic = `branches/${effectiveBranchId}/notifications`;
      const stockTopic = `branches/${effectiveBranchId}/stock`;

      unsubs.push(
        subscribe(notifTopic, (_topic, rawPayload) => {
          handleNotificationEvent(rawPayload as NotificationEventPayload, {
            branchId: effectiveBranchId,
            setNotifications,
          });
        }),
      );

      unsubs.push(
        subscribe(stockTopic, (_topic, rawPayload) => {
          const payload = rawPayload as {
            event?: string;
            productId?: string;
            currentStock?: number;
            updatedAt?: string;
          };

          if (payload.event === "STOCK_UPDATED" && payload.currentStock === 0) {
            void fetchNotifications();
          }
        }),
      );
    }

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [
    enabled,
    effectiveBranchId,
    organizationId,
    subscribe,
    fetchNotifications,
  ]);

  const handleMarkSingleAsRead = useCallback(
    async (id: string) => {
      setNotifications((prev) => prev.filter((item) => item.id !== id));

      try {
        await notificationService.markSingleAsRead(id, effectiveBranchId);
      } catch {
        toast.error("Gagal memperbarui status notifikasi");
        fetchNotifications();
      }
    },
    [effectiveBranchId, fetchNotifications],
  );

  const handleMarkAllAsRead = useCallback(async () => {
    setNotifications([]);

    try {
      await notificationService.markAllAsRead(effectiveBranchId);
    } catch {
      toast.error("Gagal menandai semua notifikasi");
      fetchNotifications();
    }
  }, [effectiveBranchId, fetchNotifications]);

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
