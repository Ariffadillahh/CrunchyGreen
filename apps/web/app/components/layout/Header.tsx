"use client";

import { useMemo } from "react";
import {
  Search,
  Bell,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { UserState } from "@/types/navigationTypes";
import { RiMenu2Line } from "react-icons/ri";

interface HeaderProps {
  pageTitle: string;
  user: UserState | null;
  displayRole: string;
  unreadCount: number;
  isSidebarCollapsed?: boolean;
  onToggleSidebarCollapse?: () => void;
  onOpenMobileSidebar: () => void;
  onOpenSearch: () => void;
  onOpenNotif: () => void;
}

export default function Header({
  pageTitle,
  user,
  displayRole,
  unreadCount,
  isSidebarCollapsed = false,
  onToggleSidebarCollapse,
  onOpenMobileSidebar,
  onOpenSearch,
  onOpenNotif,
}: HeaderProps) {
  const initials = useMemo(() => {
    if (!user?.name) return "U";

    return user.name
      .split(" ")
      .map((n) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }, [user?.name]);

  return (
    <header
      className={`fixed top-0 right-0 left-0 h-20 bg-white px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 z-30 border-b border-slate-200/70 transition-all duration-300 ease-in-out ${
        isSidebarCollapsed ? "md:left-20" : "md:left-64"
      }`}
    >
      <div className="flex items-center gap-1 md:gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="flex items-center justify-center w-10 h-10 text-slate-900 hover:bg-slate-50 hover:text-neutral-900 md:hidden shrink-0 transition-colors"
          aria-label="Buka Menu Sidebar"
        >
          <RiMenu2Line className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onToggleSidebarCollapse}
          className="hidden md:flex items-center justify-center w-10 h-10 text-slate-500 hover:text-neutral-900 shrink-0 transition-colors cursor-pointer"
          title={isSidebarCollapsed ? "Perbesar Sidebar" : "Kecilkan Sidebar"}
          aria-label={
            isSidebarCollapsed ? "Perbesar Sidebar" : "Kecilkan Sidebar"
          }
        >
          {isSidebarCollapsed ? (
            <PanelLeftOpen className="w-5 h-5" />
          ) : (
            <PanelLeftClose className="w-5 h-5" />
          )}
        </button>

        <h2 className="text-lg sm:text-xl lg:text-2xl font-light text-neutral-900 tracking-tight truncate">
          {pageTitle}
        </h2>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className="hidden lg:flex items-center justify-between w-72 xl:w-80 px-3.5 py-2 text-sm bg-slate-50/70 border border-slate-200/80 rounded-xl text-slate-400 hover:border-neutral-400 hover:bg-white transition-all cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            <Search className="w-4 h-4 text-slate-400" />
            <span>Search anything here...</span>
          </span>
          <kbd className="px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 bg-white rounded-md border border-slate-200">
            Ctrl K
          </kbd>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          className="flex lg:hidden items-center justify-center w-10 h-10 rounded-xl bg-white border border-slate-200/80 text-slate-600 hover:text-neutral-900 hover:bg-slate-50 transition-colors cursor-pointer"
          aria-label="Cari"
        >
          <Search className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenNotif}
          className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-white border border-slate-200/80 text-slate-600 hover:text-neutral-900 hover:bg-slate-50 transition-colors cursor-pointer"
          aria-label="Notifikasi"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-red-500 rounded-full ring-2 ring-white" />
          )}
        </button>

        <div className="hidden md:flex items-center gap-2.5 p-1 sm:pl-1.5 sm:pr-3 sm:py-1.5">
          <div className="relative flex items-center justify-center w-8 h-8 rounded-lg bg-[#222222] text-white font-semibold text-xs shrink-0">
            {initials}
            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-white" />
          </div>

          <div className="hidden md:flex flex-col text-left">
            <span className="text-xs font-semibold text-neutral-900 leading-tight truncate max-w-[120px]">
              {user?.name || "User"}
            </span>
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mt-0.5">
              {displayRole.replace("_", " ")}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
