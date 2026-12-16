"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { X, ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";
import { SIDEBAR_MENU } from "@/lib/sidebarMenu";
import { UserState } from "@/types/navigationTypes";
import Header from "./Header";
import NotificationDrawer from "./NotificationDrawer";
import { useNotifications } from "@/hooks/useNotifications";

const SIDEBAR_STORAGE_KEY = "sidebar:collapsed";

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

  const isPosRoute = useMemo(
    () =>
      pathname === "/pos" ||
      pathname.endsWith("/pos") ||
      pathname.includes("/pos/"),
    [pathname],
  );

  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState(false);
  // Inisialisasi false agar SSR dan Client render pertama sama persis (fix hydration mismatch)
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);

  // State visibilitas Bottom Navigation pada Mobile
  const [isBottomNavVisible, setIsBottomNavVisible] = useState(true);

  const [user, setUser] = useState<UserState | null>(null);
  const [isReady, setIsReady] = useState(false);

  const prevIsPosRouteRef = useRef<boolean>(isPosRoute);
  const lastScrollTopRef = useRef<number>(0);
  const scrollStopTimerRef = useRef<number | null>(null);

  // Sinkronisasi state client setelah mount (mencegah hydration error)
  useEffect(() => {
    const sync = () => {
      setUser(getStoredUser());
      const savedCollapsed = getStoredCollapsed();
      setIsCollapsed(isPosRoute || savedCollapsed);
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
  }, [isPosRoute]);

  // Otomatis mengecil saat baru masuk ke rute /.../pos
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

  // Deteksi scroll untuk Mobile Bottom Navigation:
  // - Scroll ke bawah -> sembunyikan
  // - Scroll ke atas / berhenti scroll -> munculkan kembali
  useEffect(() => {
    const handleScroll = (e: Event) => {
      const target = e.target;
      let currentScrollTop = 0;

      if (target === document || target === window) {
        currentScrollTop =
          window.scrollY || document.documentElement.scrollTop || 0;
      } else if (target instanceof HTMLElement) {
        // Abaikan scroll internal elemen kecil seperti dropdown/horizontal table
        if (target.scrollHeight <= target.clientHeight + 20) return;
        currentScrollTop = target.scrollTop;
      } else {
        return;
      }

      const diff = currentScrollTop - lastScrollTopRef.current;

      if (currentScrollTop <= 16) {
        setIsBottomNavVisible(true);
      } else if (diff > 6) {
        // Scroll ke bawah -> sembunyikan
        setIsBottomNavVisible(false);
      } else if (diff < -4) {
        // Scroll ke atas -> tampilkan
        setIsBottomNavVisible(true);
      }

      lastScrollTopRef.current = Math.max(0, currentScrollTop);

      // Jika berhenti scroll selama 280ms -> munculkan kembali
      if (scrollStopTimerRef.current) {
        window.clearTimeout(scrollStopTimerRef.current);
      }
      scrollStopTimerRef.current = window.setTimeout(() => {
        setIsBottomNavVisible(true);
      }, 280);
    };

    window.addEventListener("scroll", handleScroll, {
      passive: true,
      capture: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll, { capture: true });
      if (scrollStopTimerRef.current) {
        window.clearTimeout(scrollStopTimerRef.current);
      }
    };
  }, []);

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
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsNotifOpen(false);
        setIsMobileMoreOpen(false);
      } else if (e.key === "Escape") {
        setIsNotifOpen(false);
        setIsMobileMoreOpen(false);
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

  // Pembagian menu untuk Mobile Bottom Navigation (maksimal 5 slot agar proporsional)
  const { primaryBottomMenus, extraBottomMenus } = useMemo(() => {
    if (filteredMenu.length <= 5) {
      return { primaryBottomMenus: filteredMenu, extraBottomMenus: [] };
    }
    return {
      primaryBottomMenus: filteredMenu.slice(0, 4),
      extraBottomMenus: filteredMenu.slice(4),
    };
  }, [filteredMenu]);

  const isExtraMenuActive = useMemo(
    () =>
      extraBottomMenus.some(
        (menu) =>
          pathname === menu.href || pathname.startsWith(`${menu.href}/`),
      ),
    [extraBottomMenus, pathname],
  );

  const activePageTitle = useMemo(() => {
    const current = filteredMenu.find(
      (menu) => pathname === menu.href || pathname.startsWith(`${menu.href}/`),
    );
    return current?.title || "Dashboard";
  }, [filteredMenu, pathname]);

  const {
    notifications,
    unreadCount,
    handleMarkAllAsRead,
    handleMarkSingleAsRead,
  } = useNotifications(branchRole === "BRANCH_MANAGER");

  const renderDesktopSidebarContent = (collapsed: boolean) => (
    <div className="flex flex-col h-full bg-white text-slate-600 border-r border-slate-200/70 select-none">
      <div
        className={`flex items-center h-16 shrink-0 border-b border-slate-100 ${
          collapsed ? "justify-center px-3" : "justify-between px-5"
        }`}
      >
        <Link
          href="/"
          className="flex items-center gap-2.5 group min-w-0"
          title="Crunchy Green"
        >
          <Image
            src="/cg-logo.webp"
            alt="Crunchy Green"
            width={36}
            height={36}
            className="w-9 h-9 rounded-full object-contain shrink-0 transition-transform duration-150 group-hover:scale-105"
          />

          {!collapsed && (
            <span className="font-bold text-neutral-900 text-base tracking-tight truncate">
              Crunchy Green
            </span>
          )}
        </Link>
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
    </div>
  );

  return (
    <>
      {/* =========================================================
          1. DESKTOP & TABLET SIDEBAR (>= 768px)
         ========================================================= */}
      <aside
        className={`relative hidden md:flex flex-col h-full shrink-0 transition-all duration-300 ease-in-out ${
          isCollapsed ? "w-20" : "w-60"
        }`}
      >
        {renderDesktopSidebarContent(isCollapsed)}

        <button
          type="button"
          onClick={handleToggleCollapse}
          title={isCollapsed ? "Perbesar Sidebar" : "Kecilkan Sidebar"}
          aria-label={isCollapsed ? "Perbesar Sidebar" : "Kecilkan Sidebar"}
          className="hidden md:flex items-center justify-center absolute -right-3 top-[52px] z-30 w-6 h-6 rounded-full bg-white border border-slate-200 text-slate-500 hover:text-neutral-900 hover:border-slate-300 shadow-xs transition-colors cursor-pointer"
        >
          {isCollapsed ? (
            <ChevronRight className="w-3.5 h-3.5" />
          ) : (
            <ChevronLeft className="w-3.5 h-3.5" />
          )}
        </button>
      </aside>

      {isReady && filteredMenu.length > 0 && (
        <nav
          aria-label="Navigasi Bawah Mobile"
          className={`fixed bottom-3 inset-x-3 z-40 md:hidden transition-all duration-300 ease-out ${
            isBottomNavVisible || isMobileMoreOpen
              ? "translate-y-0 opacity-100 pointer-events-auto"
              : "translate-y-[130%] opacity-0 pointer-events-none"
          }`}
        >
          <div className="bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-lg shadow-black/5 rounded-2xl px-1.5 py-1.5 flex items-center justify-around gap-1">
            {primaryBottomMenus.map((menu) => {
              const Icon = menu.icon;
              const isActive =
                pathname === menu.href || pathname.startsWith(`${menu.href}/`);

              return (
                <Link
                  key={menu.href}
                  href={menu.href}
                  onClick={() => setIsMobileMoreOpen(false)}
                  className={`relative flex-1 min-w-0 flex flex-col items-center justify-center py-3 px-1 rounded-xl transition-all duration-200 active:scale-95 ${
                    isActive
                      ? "bg-[#222222] text-white shadow-xs"
                      : "text-slate-500 hover:text-neutral-900 hover:bg-slate-100/80"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                      isActive ? "scale-105 text-white" : "text-slate-500"
                    }`}
                  />
                </Link>
              );
            })}

            {extraBottomMenus.length > 0 && (
              <button
                type="button"
                onClick={() => setIsMobileMoreOpen((prev) => !prev)}
                className={`relative flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-all duration-200 active:scale-95 cursor-pointer ${
                  isMobileMoreOpen || isExtraMenuActive
                    ? "bg-[#222222] text-white shadow-xs"
                    : "text-slate-500 hover:text-neutral-900 hover:bg-slate-100/80"
                }`}
              >
                <MoreHorizontal className="w-4 h-4 shrink-0" />
                <span
                  className={`mt-1 text-[10px] leading-tight truncate max-w-full ${
                    isMobileMoreOpen || isExtraMenuActive
                      ? "font-bold text-white"
                      : "font-medium"
                  }`}
                >
                  Lainnya
                </span>
              </button>
            )}
          </div>
        </nav>
      )}

      <div
        className={`fixed inset-0 bg-black/40 backdrop-blur-xs z-50 md:hidden transition-opacity duration-300 ${
          isMobileMoreOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={() => setIsMobileMoreOpen(false)}
      />

      <div
        className={`fixed inset-x-3 bottom-20 z-50 md:hidden bg-white border border-slate-200/90 rounded-2xl shadow-xl p-3 transition-all duration-300 ease-out ${
          isMobileMoreOpen
            ? "translate-y-0 opacity-100 scale-100"
            : "translate-y-4 opacity-0 scale-95 pointer-events-none"
        }`}
      >
        <div className="flex items-center justify-between px-2 pb-2 mb-2 border-b border-slate-100">
          <span className="text-xs font-bold text-neutral-900">
            Menu Lainnya
          </span>
          <button
            type="button"
            onClick={() => setIsMobileMoreOpen(false)}
            className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-neutral-900 cursor-pointer"
            aria-label="Tutup Menu Lainnya"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {extraBottomMenus.map((menu) => {
            const Icon = menu.icon;
            const isActive =
              pathname === menu.href || pathname.startsWith(`${menu.href}/`);

            return (
              <Link
                key={menu.href}
                href={menu.href}
                onClick={() => setIsMobileMoreOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs transition-all duration-150 active:scale-95 ${
                  isActive
                    ? "bg-[#222222] text-white font-semibold"
                    : "bg-slate-50/80 text-slate-700 font-medium hover:bg-slate-100"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? "text-white" : "text-slate-500"
                  }`}
                />
                <span className="truncate">{menu.title}</span>
              </Link>
            );
          })}
        </div>
      </div>

      <Header
        pageTitle={activePageTitle}
        user={user}
        displayRole={displayRole}
        unreadCount={unreadCount}
        isSidebarCollapsed={isCollapsed}
        onOpenMobileSidebar={() => setIsMobileMoreOpen((prev) => !prev)}
        onOpenNotif={() => setIsNotifOpen(true)}
      />

      <NotificationDrawer
        isOpen={isNotifOpen}
        onClose={() => setIsNotifOpen(false)}
        notifications={notifications}
        onMarkAllAsRead={handleMarkAllAsRead}
        onMarkSingleAsRead={handleMarkSingleAsRead}
      />
    </>
  );
}
