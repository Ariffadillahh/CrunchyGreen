"use client";

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X, LogOut, Leaf, ChevronLeft, ChevronRight } from "lucide-react";
import { useLogout } from "@/hooks/useAuth";
import { useTransactions } from "@/hooks/useTransactions";
import { SIDEBAR_MENU } from "@/lib/sidebarMenu";
import { NotificationItem, UserState } from "@/types/navigationTypes";
import {
  TRANSACTION_STATUS_META,
  formatDateTime,
  formatRupiah,
} from "@/types/transactionTypes";
import Header from "./Header";
import SearchModal from "./SearchModal";
import NotificationDrawer from "./NotificationDrawer";

const SIDEBAR_STORAGE_KEY = "sidebar:collapsed";
const READ_NOTIF_STORAGE_KEY = "notifications:readIds";

function getStoredReadIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(READ_NOTIF_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function getStoredCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function getStoredUser(): UserState | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = localStorage.getItem("user") || sessionStorage.getItem("user");
    return raw ? (JSON.parse(raw) as UserState) : null;
  } catch {
    return null;
  }
}

export default function Sidebar() {
  const pathname = usePathname();
  const logoutMutation = useLogout();

  const isPosRoute = useMemo(
    () =>
      pathname === "/pos" ||
      pathname.endsWith("/pos") ||
      pathname.includes("/pos/"),
    [pathname],
  );

  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    const saved = getStoredCollapsed();
    return isPosRoute || saved;
  });
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState<string[]>(getStoredReadIds);

  const [user, setUser] = useState<UserState | null>(null);
  const [isReady, setIsReady] = useState(false);

  const prevIsPosRouteRef = useRef<boolean>(isPosRoute);

  const { data: recentTransactionsData } = useTransactions(
    { page: 1, limit: 8 },
    isReady && Boolean(user),
  );

  // Otomatis mengecil saat baru masuk ke rute /.../pos, namun tetap bebas di-expand/collapse manual
  useEffect(() => {
    const wasPos = prevIsPosRouteRef.current;
    prevIsPosRouteRef.current = isPosRoute;

    if (!wasPos && isPosRoute) {
      const timer = window.setTimeout(() => {
        setIsCollapsed(true);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [isPosRoute]);

  const handleToggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    const sync = () => {
      setUser(getStoredUser());
      setReadNotifIds(getStoredReadIds());
      setIsReady(true);
    };

    const timer = window.setTimeout(sync, 0);

    window.addEventListener("storage", sync);
    window.addEventListener("user-state-change", sync);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", sync);
      window.removeEventListener("user-state-change", sync);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsNotifOpen(false);
        setIsSearchModalOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setIsSearchModalOpen(false);
        setIsNotifOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const orgRole =
    user?.organizations?.[0]?.role || user?.organizationMemberships?.[0]?.role;
  const branchRole =
    user?.branches?.[0]?.role || user?.branchMemberships?.[0]?.role;
  const displayRole = orgRole || branchRole || "USER";

  const filteredMenu = useMemo(() => {
    return SIDEBAR_MENU.filter((item) => {
      if (orgRole && item.roles.includes(orgRole)) return true;
      if (branchRole && item.roles.includes(branchRole)) return true;
      return false;
    });
  }, [orgRole, branchRole]);

  const activePageTitle = useMemo(() => {
    const current = filteredMenu.find(
      (menu) => pathname === menu.href || pathname.startsWith(`${menu.href}/`),
    );
    return current?.title || "Dashboard";
  }, [filteredMenu, pathname]);

  const notifications = useMemo<NotificationItem[]>(() => {
    const txs = recentTransactionsData?.data ?? [];
    return txs.map((tx) => {
      const statusLabel =
        TRANSACTION_STATUS_META[tx.status]?.label ?? tx.status;
      return {
        id: tx.id,
        title: `Transaksi ${tx.transactionNumber} • ${statusLabel}`,
        description: `${tx.branch.name} • Total ${formatRupiah(tx.totalAmount)} oleh ${tx.createdBy.name}`,
        time: formatDateTime(tx.createdAt),
        isUnread: !readNotifIds.includes(tx.id),
      };
    });
  }, [recentTransactionsData, readNotifIds]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.isUnread).length,
    [notifications],
  );

  const markAllAsRead = useCallback(() => {
    const allIds = Array.from(
      new Set([...readNotifIds, ...notifications.map((n) => n.id)]),
    );
    setReadNotifIds(allIds);
    try {
      localStorage.setItem(READ_NOTIF_STORAGE_KEY, JSON.stringify(allIds));
    } catch {}
  }, [readNotifIds, notifications]);

  const markSingleAsRead = useCallback(
    (id: string) => {
      if (readNotifIds.includes(id)) return;
      const next = [...readNotifIds, id];
      setReadNotifIds(next);
      try {
        localStorage.setItem(READ_NOTIF_STORAGE_KEY, JSON.stringify(next));
      } catch {}
    },
    [readNotifIds],
  );

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex flex-col h-full bg-white text-slate-600 border-r border-slate-200/70 select-none">
      <div
        className={`flex items-center h-16 shrink-0 border-b border-slate-100 ${
          collapsed ? "justify-center px-3" : "justify-between px-5"
        }`}
      >
        <Link
          href="/"
          className="flex items-center gap-2.5 group min-w-0"
          onClick={() => setIsMobileOpen(false)}
          title="Crunchy Green"
        >
          <div className="flex items-center justify-center w-8 h-8 rounded-xl bg-[#222222] text-white shadow-xs shrink-0 transition-transform duration-150 group-hover:scale-105">
            <Leaf className="w-4 h-4 stroke-[2.2]" />
          </div>

          {!collapsed && (
            <span className="font-bold text-neutral-900 text-base tracking-tight truncate">
              Crunchy Green
            </span>
          )}
        </Link>

        <button
          type="button"
          onClick={() => setIsMobileOpen(false)}
          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-neutral-900 md:hidden"
          aria-label="Tutup Sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav
        className={`flex-1 py-3 space-y-1 overflow-y-auto custom-scrollbar ${
          collapsed ? "px-2.5" : "px-3.5"
        }`}
      >
        {!isReady ? (
          <div className="space-y-2 animate-pulse px-1">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-10 rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : filteredMenu.length === 0 ? (
          !collapsed && (
            <div className="px-3 py-4 text-xs text-slate-400 text-center">
              Menu tidak tersedia untuk role ini
            </div>
          )
        ) : (
          filteredMenu.map((menu) => {
            const Icon = menu.icon;
            const isActive =
              pathname === menu.href || pathname.startsWith(`${menu.href}/`);

            return (
              <Link
                key={menu.href}
                href={menu.href}
                onClick={() => setIsMobileOpen(false)}
                title={collapsed ? menu.title : undefined}
                className={`relative group flex items-center rounded-xl text-[13px] transition-all duration-150 ${
                  collapsed
                    ? "justify-center w-11 h-10 mx-auto px-0"
                    : "gap-3 px-3.5 py-2.5"
                } ${
                  isActive
                    ? "bg-neutral-100 text-neutral-900 font-semibold"
                    : "text-slate-500 font-medium hover:bg-slate-50 hover:text-neutral-900"
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-[#222222] rounded-r-full" />
                )}

                <Icon
                  className={`w-[17px] h-[17px] shrink-0 transition-colors duration-150 ${
                    isActive
                      ? "text-neutral-900"
                      : "text-slate-400 group-hover:text-neutral-900"
                  }`}
                />

                {!collapsed && <span className="truncate">{menu.title}</span>}
              </Link>
            );
          })
        )}
      </nav>

      <div
        className={`mt-auto shrink-0 border-t border-slate-100 ${
          collapsed ? "p-2.5" : "p-3.5"
        }`}
      >
        <button
          type="button"
          onClick={() => {
            setIsMobileOpen(false);
            logoutMutation.mutate();
          }}
          disabled={logoutMutation.isPending}
          title={collapsed ? "Log out" : undefined}
          className={`flex items-center rounded-xl text-[13px] font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors disabled:opacity-50 cursor-pointer ${
            collapsed
              ? "justify-center w-11 h-10 mx-auto px-0"
              : "gap-3 w-full px-3.5 py-2.5"
          }`}
        >
          <LogOut className="w-[17px] h-[17px] shrink-0" />
          {!collapsed && (
            <span>{logoutMutation.isPending ? "Keluar..." : "Log out"}</span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`relative hidden md:flex flex-col h-full shrink-0 transition-all duration-300 ease-in-out ${
          isCollapsed ? "w-20" : "w-60"
        }`}
      >
        {renderSidebarContent(isCollapsed)}

        <button
          type="button"
          onClick={handleToggleCollapse}
          title={isCollapsed ? "Perbesar Sidebar" : "Kecilkan Sidebar"}
          aria-label={isCollapsed ? "Perbesar Sidebar" : "Kecilkan Sidebar"}
          className="hidden md:flex items-center justify-center absolute -right-3 top-[52px] z-40 w-6 h-6 rounded-full bg-white border border-slate-200 text-slate-500 hover:text-neutral-900 hover:border-slate-300 shadow-xs transition-colors cursor-pointer"
        >
          {isCollapsed ? (
            <ChevronRight className="w-3.5 h-3.5" />
          ) : (
            <ChevronLeft className="w-3.5 h-3.5" />
          )}
        </button>
      </aside>

      <div
        className={`fixed inset-0 bg-black/40 backdrop-blur-xs z-50 md:hidden transition-opacity duration-300 ${
          isMobileOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={() => setIsMobileOpen(false)}
      />

      <div
        className={`fixed inset-y-0 left-0 z-50 w-64 transform md:hidden transition-transform duration-300 ${
          isMobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {renderSidebarContent(false)}
      </div>

      <Header
        pageTitle={activePageTitle}
        user={user}
        displayRole={displayRole}
        unreadCount={unreadCount}
        isSidebarCollapsed={isCollapsed}
        onOpenMobileSidebar={() => setIsMobileOpen(true)}
        onOpenSearch={() => setIsSearchModalOpen(true)}
        onOpenNotif={() => setIsNotifOpen(true)}
      />

      <SearchModal
        isOpen={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
        menus={filteredMenu}
      />

      <NotificationDrawer
        isOpen={isNotifOpen}
        onClose={() => setIsNotifOpen(false)}
        notifications={notifications}
        onMarkAllAsRead={markAllAsRead}
        onMarkSingleAsRead={markSingleAsRead}
      />
    </>
  );
}
