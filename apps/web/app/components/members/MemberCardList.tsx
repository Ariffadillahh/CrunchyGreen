"use client";

import React from "react";
import { Search, LogIn, LogOut, Store } from "lucide-react";
import { BranchMemberItem } from "@/types/memberTypes";

export type MemberRoleFilter =
  | "ALL"
  | "ORG_ADMIN"
  | "BRANCH_MANAGER"
  | "CASHIER";

interface MemberCardListProps {
  members: BranchMemberItem[];
  isLoading: boolean;
  isOrgAdmin: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  roleFilter: MemberRoleFilter;
  onRoleFilterChange: (role: MemberRoleFilter) => void;
}

function formatDateTime(dateStr?: string | null) {
  if (!dateStr) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(dateStr));
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function MemberCardList({
  members,
  isLoading,
  isOrgAdmin,
  searchQuery,
  onSearchChange,
  roleFilter,
  onRoleFilterChange,
}: MemberCardListProps) {
  const filterTabs: { id: MemberRoleFilter; label: string }[] = isOrgAdmin
    ? [
        { id: "ALL", label: "Semua" },
        { id: "ORG_ADMIN", label: "Owner / Admin" },
        { id: "BRANCH_MANAGER", label: "Manager" },
        { id: "CASHIER", label: "Cashier" },
      ]
    : [
        { id: "ALL", label: "Semua" },
        { id: "BRANCH_MANAGER", label: "Manager" },
        { id: "CASHIER", label: "Cashier" },
      ];

  return (
    <div className="lg:col-span-7 space-y-4">
      {/* Filter Role & Search Bar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onRoleFilterChange(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                roleFilter === tab.id
                  ? "bg-[#222222] text-white"
                  : "text-slate-500 hover:bg-slate-100 hover:text-neutral-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari nama atau email staf..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
          />
        </div>
      </div>

      {/* Grid Kartu Staf */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-44 rounded-2xl bg-white border border-slate-200/80 animate-pulse"
            />
          ))}
        </div>
      ) : members.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-10 text-center">
          <p className="text-sm font-semibold text-neutral-900">
            Tidak ada anggota tim ditemukan
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Tambahkan anggota baru atau ubah filter pencarian Anda.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {members.map((member) => {
            const orgRole = (member as any).organizationMemberships?.[0]?.role;
            const branchMembership = member.branchMemberships?.[0];
            const displayRole =
              orgRole === "OWNER"
                ? "Owner"
                : orgRole === "ADMIN"
                  ? "Admin"
                  : branchMembership?.role === "BRANCH_MANAGER"
                    ? "Manager"
                    : "Cashier";

            const isElevatedRole =
              orgRole === "OWNER" ||
              orgRole === "ADMIN" ||
              branchMembership?.role === "BRANCH_MANAGER";

            const lastSession = member.authentications?.[0];
            const isOnline =
              lastSession &&
              !lastSession.revokedAt &&
              new Date(lastSession.expiresAt) > new Date();

            return (
              <div
                key={member.id}
                className="bg-white border border-slate-200/80 rounded-2xl p-4 hover:border-neutral-300 transition-all flex flex-col justify-between gap-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-[#222222] text-white font-bold text-xs shrink-0">
                      {getInitials(member.name)}
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                          isOnline ? "bg-emerald-500" : "bg-slate-300"
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-neutral-900 truncate">
                        {member.name}
                      </h3>
                      <p className="text-xs text-slate-400 truncate">
                        {member.email}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                      isElevatedRole
                        ? "bg-[#222222] text-white"
                        : "bg-neutral-100 text-neutral-800"
                    }`}
                  >
                    {displayRole}
                  </span>
                </div>

                {/* Info Cabang (Berguna saat Admin melihat seluruh cabang) */}
                {isOrgAdmin && branchMembership?.branch?.name && (
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 bg-slate-50 px-2.5 py-1 rounded-lg w-fit">
                    <Store className="w-3 h-3 text-slate-400" />
                    <span className="truncate">
                      {branchMembership.branch.name}
                    </span>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <LogIn className="w-3.5 h-3.5 text-emerald-600" />
                      Login Terakhir
                    </span>
                    <span className="font-semibold text-neutral-800">
                      {formatDateTime(lastSession?.createdAt)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <LogOut className="w-3.5 h-3.5 text-rose-500" />
                      Logout Terakhir
                    </span>
                    <span className="font-semibold text-neutral-800">
                      {isOnline ? (
                        <span className="text-emerald-600">Sedang Aktif</span>
                      ) : (
                        formatDateTime(lastSession?.revokedAt)
                      )}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
