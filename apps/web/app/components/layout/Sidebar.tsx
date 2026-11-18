"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X, LogOut, Leaf } from "lucide-react";
import { useLogout } from "@/hooks/useAuth";
import { SIDEBAR_MENU } from "@/lib/sidebarMenu";
import { NotificationItem, UserState } from "@/types/navigation";
import Header from "./Header";
import SearchModal from "./SearchModal";
import NotificationDrawer from "./NotificationDrawer";

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "1",
    title: "Stok Bahan Menipis",
    description: "Stok kemasan cup ukuran L tersisa 15 pcs di cabang utama.",
    time: "5 menit lalu",
    isUnread: true,
  },
  {
    id: "2",
    title: "Transaksi Baru #TRX-1042",
    description: "Pembayaran QRIS sebesar Rp 85.000 berhasil dikonfirmasi.",
    time: "24 menit lalu",
    isUnread: true,
  },
  {
    id: "3",
    title: "Laporan Harian Siap",
    description: "Rekap penjualan shift pagi telah tersedia untuk ditinjau.",
    time: "2 jam lalu",
    isUnread: false,
  },
];

function getStoredUser(): UserState | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = localStorage.getItem("user") || sessionStorage.getItem("user");
    if (!raw) return null;
    return JSON.parse(raw) as UserState;
  } catch {
    return null;
  }
}

export default function Sidebar() {
  const pathname = usePathname();
  const logoutMutation = useLogout();

  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    INITIAL_NOTIFICATIONS,
  );

  const [user, setUser] = useState<UserState | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const sync = () => {
      setUser(getStoredUser());
      setIsReady(true);
    };

    sync();

    window.addEventListener("storage", sync);
    window.addEventListener("user-state-change", sync);

    return () => {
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

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.isUnread).length,
    [notifications],
  );

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isUnread: false })));
  };

  const markSingleAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isUnread: false } : n)),
    );
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white text-slate-600 border-r border-slate-100 select-none">
      <div className="flex items-center justify-between px-6 h-20 shrink-0">
        <Link
          href="/"
          className="flex items-center gap-3 group"
          onClick={() => setIsMobileOpen(false)}
        >
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/25 transition-transform duration-150 group-hover:scale-105">
            <Leaf className="w-5 h-5 stroke-[2.2]" />
          </div>

          <span className="font-bold text-slate-900 text-lg tracking-tight">
            Crunchy Green
          </span>
        </Link>

        <button
          onClick={() => setIsMobileOpen(false)}
          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 md:hidden"
          aria-label="Tutup Sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-4 py-2 space-y-1.5 overflow-y-auto custom-scrollbar">
        {!isReady ? (
          <div className="space-y-2.5 animate-pulse px-1">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-11 rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : filteredMenu.length === 0 ? (
          <div className="px-3 py-4 text-xs text-slate-400 text-center">
            Menu tidak tersedia untuk role ini
          </div>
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
                className={`relative group flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm transition-all duration-150 ${
                  isActive
                    ? "bg-[#F3F5F9] text-slate-900 font-semibold"
                    : "text-slate-500 font-medium hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-blue-600 rounded-r-full" />
                )}

                <Icon
                  className={`w-[18px] h-[18px] shrink-0 transition-colors duration-150 ${
                    isActive
                      ? "text-blue-600"
                      : "text-slate-400 group-hover:text-slate-700"
                  }`}
                />

                <span className="truncate">{menu.title}</span>
              </Link>
            );
          })
        )}
      </nav>

      <div className="p-4 mt-auto shrink-0">
        <button
          onClick={() => {
            setIsMobileOpen(false);
            logoutMutation.mutate();
          }}
          disabled={logoutMutation.isPending}
          className="flex items-center gap-3.5 w-full px-4 py-3 rounded-xl text-sm font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors disabled:opacity-50"
        >
          <LogOut className="w-[18px] h-[18px] text-slate-400" />
          <span>{logoutMutation.isPending ? "Keluar..." : "Log out"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden md:flex flex-col w-64 h-full shrink-0">
        {renderSidebarContent()}
      </aside>

      <div
        className={`fixed inset-0 bg-slate-900/30 backdrop-blur-xs z-50 md:hidden transition-opacity duration-300 ${
          isMobileOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={() => setIsMobileOpen(false)}
      />

      <div
        className={`fixed inset-y-0 left-0 z-50 w-72 transform md:hidden transition-transform duration-300 ${
          isMobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {renderSidebarContent()}
      </div>

      <Header
        pageTitle={activePageTitle}
        user={user}
        displayRole={displayRole}
        unreadCount={unreadCount}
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
