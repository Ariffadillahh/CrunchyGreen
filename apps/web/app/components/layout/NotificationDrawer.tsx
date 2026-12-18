"use client";

import { useState, useMemo } from "react";
import { Bell, X, CheckCheck, Clock, Store } from "lucide-react";
import { NotificationItem } from "@/types/navigationTypes";

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkAllAsRead: () => void;
  onMarkSingleAsRead: (id: string) => void;
}

export default function NotificationDrawer({
  isOpen,
  onClose,
  notifications,
  onMarkAllAsRead,
  onMarkSingleAsRead,
}: NotificationDrawerProps) {
  const [notifTab, setNotifTab] = useState<"all" | "unread">("all");

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.isUnread).length,
    [notifications],
  );

  const displayedNotifications = useMemo(() => {
    if (notifTab === "unread") {
      return notifications.filter((n) => n.isUnread);
    }
    return notifications;
  }, [notifications, notifTab]);

  return (
    <>
      <div
        className={`fixed inset-0 bg-black/40 backdrop-blur-xs z-50 transition-opacity duration-300 ${
          isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={onClose}
      />

      <aside
        className={`fixed inset-y-0 right-0 z-50 w-80 sm:w-96 bg-white border-l border-slate-200/80 shadow-2xl flex flex-col transform transition-transform duration-300 ease-out ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-6 h-20 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-bold text-neutral-900">Notifikasi</h3>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 text-xs font-semibold text-white bg-[#222222] rounded-full">
                {unreadCount} baru
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-neutral-900 transition-colors cursor-pointer"
            aria-label="Tutup Notifikasi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-slate-100 bg-slate-50/60 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setNotifTab("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                notifTab === "all"
                  ? "bg-[#222222] text-white"
                  : "text-slate-500 hover:text-neutral-900"
              }`}
            >
              Semua
            </button>

            <button
              type="button"
              onClick={() => setNotifTab("unread")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                notifTab === "unread"
                  ? "bg-[#222222] text-white"
                  : "text-slate-500 hover:text-neutral-900"
              }`}
            >
              Belum dibaca
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllAsRead}
              className="flex items-center gap-1 text-xs font-medium text-neutral-800 hover:text-black underline underline-offset-4 whitespace-nowrap cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Tandai dibaca</span>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 custom-scrollbar">
          {displayedNotifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-center px-4">
              <div className="w-11 h-11 rounded-2xl bg-neutral-100 flex items-center justify-center text-neutral-500 mb-3">
                <Bell className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-neutral-900">
                Tidak ada notifikasi
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Semua pemberitahuan terbaru akan muncul di sini.
              </p>
            </div>
          ) : (
            displayedNotifications.map((notif) => (
              <div
                key={notif.id}
                onClick={() => onMarkSingleAsRead(notif.id)}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                  notif.isUnread
                    ? "bg-neutral-50 border-neutral-300/80 hover:bg-neutral-100/80"
                    : "bg-white border-slate-100 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-neutral-900 leading-snug">
                    {notif.title}
                  </p>
                  {notif.isUnread && (
                    <span className="w-2 h-2 rounded-full bg-red-500 shrink-0 mt-1" />
                  )}
                </div>

                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  {notif.description}
                </p>

                <div className="flex items-center justify-between gap-2 mt-2.5">
                  <div className="flex items-center gap-1 text-[11px] text-slate-400">
                    <Clock className="w-3 h-3 shrink-0" />
                    <span>{notif.time}</span>
                  </div>

                  {notif.branchName && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold truncate max-w-[160px]">
                      <Store className="w-3 h-3 shrink-0" />
                      <span className="truncate">{notif.branchName}</span>
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </>
  );
}
