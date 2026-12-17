"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import toast from "react-hot-toast";
import { NotificationItem } from "@/types/navigationTypes";
import { NotificationEventPayload } from "@/types/mqttTypes";
import { notificationService } from "@/services/notificationService";
import { useMqtt } from "@/providers/MqttProvider";
import { handleNotificationEvent } from "@/lib/mqttHandlers";

export function useNotifications(enabled = true, branchId?: string) {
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
      console.error("Gagal memuat notifikasi:", error);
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
    if (!enabled || !effectiveBranchId) return;

    const topic = `branches/${effectiveBranchId}/notifications`;

    return subscribe(topic, (_, rawPayload) => {
      handleNotificationEvent(rawPayload as NotificationEventPayload, {
        branchId: effectiveBranchId,
        setNotifications,
      });
    });
  }, [enabled, effectiveBranchId, subscribe]);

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
