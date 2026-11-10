"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, Bell, Menu, X, Sparkles, LogOut } from "lucide-react";
import { useLogout } from "@/hooks/useAuth";
import { RoleType, SIDEBAR_MENU } from "@/lib/sidebarMenu";
import { readUser } from "@/lib/authStorage";

interface OrganizationMember {
  id: string;
  role: RoleType;
  organization: {
    id: string;
    name: string;
    slug: string;
  };
}

interface BranchMember {
  id: string;
  role: RoleType;
  branch?: {
    id: string;
    name: string;
  };
}

interface UserState {
  id: string;
  name: string;
  email: string;
  organizations?: OrganizationMember[];
  branches?: BranchMember[];
}

export default function Sidebar() {
  const pathname = usePathname();
  const logoutMutation = useLogout();
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const [user, setUser] = useState<UserState | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const sync = () => {
      setUser(readUser<UserState>());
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

  const orgRole = user?.organizations?.[0]?.role;
  const branchRole = user?.branches?.[0]?.role;
  const displayRole = orgRole || branchRole || "USER";

  const initials = useMemo(() => {
    if (!user?.name) return "U";
    return user.name
      .split(" ")
      .map((n) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }, [user]);

  const hasAccess = (allowedRoles: RoleType[]) => {
    if (orgRole && allowedRoles.includes(orgRole)) return true;
    if (branchRole && allowedRoles.includes(branchRole)) return true;
    return false;
  };

  const filteredMenu = SIDEBAR_MENU.filter((item) => hasAccess(item.roles));

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#1E1916] text-[#E8DFD8] border-r border-[#382E29] select-none">
      <div className="flex items-center justify-between px-5 h-16 border-b border-[#382E29] shrink-0">
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center w-9 h-9 rounded-full bg-[#D49BA3] border-2 border-[#5C3D2E] shadow-sm shrink-0">
            <span className="font-extrabold text-[#5C3D2E] text-xs tracking-tighter">
              CG
            </span>
            <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-[#5C3D2E] rounded-full flex items-center justify-center">
              <Sparkles className="w-1.5 h-1.5 text-[#D49BA3]" />
            </div>
          </div>
          <h1 className="font-bold text-[#F4ECE6] text-base tracking-wide">
            Crunchy Green
          </h1>
        </div>

        <button
          onClick={() => setIsMobileOpen(false)}
          className="p-1 rounded-lg text-[#A89F98] hover:bg-[#2C2420] md:hidden"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto custom-scrollbar">
        {!isReady ? (
          <div className="space-y-2 animate-pulse">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 rounded-xl bg-[#2C2420]" />
            ))}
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
                className={`group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? "bg-[#5C3D2E] text-white shadow-md shadow-[#5C3D2E]/20"
                    : "text-[#A89F98] hover:bg-[#2C2420] hover:text-[#F4ECE6]"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                    isActive
                      ? "text-[#D49BA3]"
                      : "text-[#8C7E75] group-hover:text-[#D49BA3]"
                  }`}
                />
                <span className="truncate">{menu.title}</span>
              </Link>
            );
          })
        )}
      </nav>

      <div className="p-3 border-t border-[#382E29] bg-[#14100E]/50 space-y-2 shrink-0">
        <button
          onClick={() => {
            setIsMobileOpen(false);
            logoutMutation.mutate();
          }}
          disabled={logoutMutation.isPending}
          className="flex items-center gap-2 w-full px-3 py-1.5 rounded-lg text-xs font-medium text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{logoutMutation.isPending ? "Keluar..." : "Keluar"}</span>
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
        className={`fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 md:hidden transition-opacity duration-300 ${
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

      <header className="fixed top-0 right-0 left-0 md:left-64 h-16 bg-white border-b border-slate-200 text-slate-700 px-4 md:px-6 flex items-center justify-between z-30 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsMobileOpen(true)}
            className="p-2 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 md:hidden transition-colors"
            aria-label="Buka Menu Sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="relative hidden sm:block w-64 md:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Cari sesuatu... (Ctrl + K)"
              className="w-full pl-9 pr-4 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-slate-400 transition-colors"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 md:gap-4">
          <button className="relative p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors">
            <Bell className="w-4 h-4" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full" />
          </button>

          <div className="h-6 w-[1px] bg-slate-200" />

          <div className="flex items-center gap-3 p-1 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer">
            <div className="relative flex items-center justify-center w-9 h-9 rounded-full bg-slate-800 text-white font-semibold text-xs shrink-0 shadow-sm">
              {initials}
              <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white" />
            </div>

            <div className="hidden sm:flex flex-col text-left">
              <span className="text-sm font-semibold text-slate-800 leading-tight truncate max-w-[140px]">
                {user?.name || "User"}
              </span>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mt-0.5">
                {displayRole.replace("_", " ")}
              </span>
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
