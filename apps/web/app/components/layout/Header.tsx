"use client";

import { useMemo } from "react";
import { Search, Bell, Menu } from "lucide-react";
import { UserState } from "@/types/navigation";

interface HeaderProps {
  pageTitle: string;
  user: UserState | null;
  displayRole: string;
  unreadCount: number;
  onOpenMobileSidebar: () => void;
  onOpenSearch: () => void;
  onOpenNotif: () => void;
}

export default function Header({
  pageTitle,
  user,
  displayRole,
  unreadCount,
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
    <header className="fixed top-0 right-0 left-0 md:left-64 h-20 bg-white px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 z-30 shadow-[0_1px_3px_rgba(0,0,0,0.08)]">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="flex items-center justify-center w-10 h-10 rounded-xl bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-50 md:hidden shrink-0 transition-colors shadow-2xs"
          aria-label="Buka Menu Sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>

        <h2 className="text-lg sm:text-xl lg:text-2xl font-bold text-slate-900 tracking-tight truncate">
          {pageTitle}
        </h2>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className="hidden lg:flex items-center justify-between w-72 xl:w-80 px-3.5 py-2 text-sm bg-white border border-slate-200/70 rounded-xl text-slate-400 hover:border-slate-300 hover:bg-slate-50/70 shadow-2xs transition-all cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            <Search className="w-4 h-4 text-slate-400" />
            <span>Search anything here...</span>
          </span>
          <kbd className="px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 bg-slate-100 rounded-md border border-slate-200/80">
            Ctrl K
          </kbd>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          className="flex lg:hidden items-center justify-center w-10 h-10 rounded-xl bg-white border border-slate-200/70 text-slate-500 hover:text-slate-800 hover:bg-slate-50 shadow-2xs transition-colors"
          aria-label="Cari"
        >
          <Search className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenNotif}
          className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-white border border-slate-200/70 text-slate-500 hover:text-slate-800 hover:bg-slate-50 shadow-2xs transition-colors cursor-pointer"
          aria-label="Notifikasi"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white" />
          )}
        </button>

        <div className="flex items-center gap-2.5 p-1 sm:pl-1.5 sm:pr-3 sm:py-1.5 rounded-xl bg-white border border-slate-200/70 hover:bg-slate-50 shadow-2xs transition-colors cursor-pointer">
          <div className="relative flex items-center justify-center w-8 h-8 rounded-lg bg-blue-600 text-white font-semibold text-xs shrink-0">
            {initials}
            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-white" />
          </div>

          <div className="hidden md:flex flex-col text-left">
            <span className="text-xs font-semibold text-slate-800 leading-tight truncate max-w-[120px]">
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
