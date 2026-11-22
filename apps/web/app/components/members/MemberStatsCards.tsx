"use client";

import React from "react";
import { Users, ShieldCheck, Activity } from "lucide-react";

interface MemberStatsCardsProps {
  total: number;
  cashiers: number;
  activeOnline: number;
  isOrgAdmin: boolean;
  isLoading?: boolean;
}

export default function MemberStatsCards({
  total,
  cashiers,
  activeOnline,
  isOrgAdmin,
  isLoading = false,
}: MemberStatsCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {isOrgAdmin ? "Total Anggota Tim" : "Total Staf Cabang"}
          </p>
          {isLoading ? (
            <div className="h-8 w-12 rounded-lg bg-slate-200 animate-pulse mt-1" />
          ) : (
            <p className="text-2xl font-bold text-neutral-900 mt-1">{total}</p>
          )}
        </div>
        <div className="w-10 h-10 rounded-xl bg-neutral-100 text-neutral-900 flex items-center justify-center">
          <Users className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">Akun Cashier</p>
          {isLoading ? (
            <div className="h-8 w-12 rounded-lg bg-slate-200 animate-pulse mt-1" />
          ) : (
            <p className="text-2xl font-bold text-neutral-900 mt-1">
              {cashiers}
            </p>
          )}
        </div>
        <div className="w-10 h-10 rounded-xl bg-neutral-100 text-neutral-900 flex items-center justify-center">
          <ShieldCheck className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Sesi Sedang Aktif
          </p>
          {isLoading ? (
            <div className="h-8 w-12 rounded-lg bg-emerald-100 animate-pulse mt-1" />
          ) : (
            <p className="text-2xl font-bold text-emerald-600 mt-1">
              {activeOnline}
            </p>
          )}
        </div>
        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
          <Activity className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}
