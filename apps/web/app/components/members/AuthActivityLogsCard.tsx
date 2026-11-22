"use client";

import React from "react";
import {
  Activity,
  Clock,
  LogIn,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { BranchAuthLogItem } from "@/types/memberTypes";

type LogUserWithOrg = BranchAuthLogItem["user"] & {
  organizationMemberships?: {
    role?: "OWNER" | "ADMIN" | string;
  }[];
};

interface AuthActivityLogsCardProps {
  logs: BranchAuthLogItem[];
  isLoading: boolean;
  isFetching: boolean;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  onPageChange: (nextPage: number) => void;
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

export default function AuthActivityLogsCard({
  logs,
  isLoading,
  isFetching,
  pagination,
  onPageChange,
}: AuthActivityLogsCardProps) {
  return (
    <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl p-5 flex flex-col">
      <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-blue-50 shrink-0">
            <Activity className="w-4.5 h-4.5 text-blue-600" strokeWidth={2} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-neutral-900">
              Aktivitas Login &amp; Logout
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Riwayat sesi masuk dan keluar akun pengguna
            </p>
          </div>
        </div>
        <Clock className="w-4 h-4 text-slate-400 shrink-0" />
      </div>

      {isLoading ? (
        <div className="space-y-2.5 animate-pulse">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/60 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-slate-200" />
                  <div className="w-28 h-3.5 rounded bg-slate-200" />
                </div>
                <div className="w-14 h-4 rounded-md bg-slate-200" />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  <div className="w-3.5 h-3.5 rounded-full bg-slate-200" />
                  <div className="w-24 h-3 rounded bg-slate-200" />
                </div>
                <div className="flex items-center gap-1.5 justify-end">
                  <div className="w-3.5 h-3.5 rounded-full bg-slate-200" />
                  <div className="w-20 h-3 rounded bg-slate-200" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : logs.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400">
          Belum ada catatan aktivitas login/logout.
        </div>
      ) : (
        <>
          <div
            className={`space-y-2.5 transition-opacity duration-150 ${
              isFetching ? "opacity-60" : "opacity-100"
            }`}
          >
            {logs.map((log) => {
              const userWithOrg = log.user as LogUserWithOrg;
              const orgRole = userWithOrg.organizationMemberships?.[0]?.role;
              const branchRole = log.user.branchMemberships?.[0]?.role;
              const roleLabel =
                orgRole === "OWNER"
                  ? "Owner"
                  : orgRole === "ADMIN"
                    ? "Admin"
                    : branchRole === "BRANCH_MANAGER"
                      ? "Manager"
                      : "Cashier";

              return (
                <div
                  key={log.id}
                  className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/60 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-[#222222] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                        {getInitials(log.user.name)}
                      </span>
                      <span className="text-xs font-bold text-neutral-900 truncate">
                        {log.user.name}
                      </span>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 shrink-0">
                      {roleLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <LogIn className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">
                        {formatDateTime(log.createdAt)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-slate-600 justify-end">
                      <LogOut className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                      <span className="truncate">
                        {log.revokedAt ? (
                          formatDateTime(log.revokedAt)
                        ) : (
                          <span className="text-emerald-600 font-semibold">
                            Aktif
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-100">
              <span className="text-[11px] font-medium text-slate-500">
                Hal{" "}
                <strong className="text-neutral-900">{pagination.page}</strong>{" "}
                dari{" "}
                <strong className="text-neutral-900">
                  {pagination.totalPages}
                </strong>
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
                  disabled={pagination.page <= 1 || isFetching}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-neutral-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onPageChange(
                      Math.min(pagination.totalPages, pagination.page + 1),
                    )
                  }
                  disabled={
                    pagination.page >= pagination.totalPages || isFetching
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-neutral-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
