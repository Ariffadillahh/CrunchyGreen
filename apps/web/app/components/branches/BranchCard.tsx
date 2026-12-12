"use client";

import React, { useMemo } from "react";
import {
  MapPin,
  Phone,
  Users,
  Package,
  ReceiptText,
  Pencil,
  Trash2,
  ChevronRight,
} from "lucide-react";
import { useBranchMembers } from "@/hooks/useMembers";
import { BranchItem } from "@/services/branchService";

interface BranchCardProps {
  branch: BranchItem;
  isHydrated: boolean;
  isOrgAdmin: boolean;
  onOpenManageTeam: (branch: BranchItem) => void;
  onEditBranch: (branch: BranchItem) => void;
  onDeleteBranch: (branch: BranchItem) => void;
}

export default function BranchCard({
  branch,
  isHydrated,
  isOrgAdmin,
  onOpenManageTeam,
  onEditBranch,
  onDeleteBranch,
}: BranchCardProps) {
  const { data: branchMembers = [], isLoading: isLoadingMembers } =
    useBranchMembers(branch.id, isHydrated && Boolean(branch.id));

  const onlineCount = useMemo(() => {
    return branchMembers.filter((m) => {
      const lastAuth = m.authentications?.[0];
      return (
        lastAuth &&
        !lastAuth.revokedAt &&
        new Date(lastAuth.expiresAt) > new Date()
      );
    }).length;
  }, [branchMembers]);

  const visibleAvatars = branchMembers.slice(0, 4);
  const extraCount = Math.max(0, branchMembers.length - 4);

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-neutral-300 transition-all">
      <div className="space-y-3">
        {/* Header Card */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-block px-2 py-0.5 text-[10px] font-mono font-bold rounded-md bg-slate-100 text-slate-700">
              {branch.code}
            </span>
            <h2 className="text-base font-bold text-neutral-900 mt-1.5">
              {branch.name}
            </h2>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
              branch.isActive
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                branch.isActive ? "bg-emerald-500" : "bg-slate-400"
              }`}
            />
            {branch.isActive ? "Aktif" : "Nonaktif"}
          </span>
        </div>

        {/* Info Kontak & Alamat */}
        <div className="space-y-1.5 text-xs text-slate-500">
          <p className="flex items-start gap-2">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
            <span className="line-clamp-1">
              {branch.address || "Alamat belum diisi"}
            </span>
          </p>
          <p className="flex items-center gap-2">
            <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{branch.phone || "No. telepon belum diisi"}</span>
          </p>
        </div>

        {/* Statistik Ringkas */}
        {branch._count && (
          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-[11px] text-slate-600">
            <div className="bg-slate-50 rounded-xl px-2.5 py-2 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="font-semibold">
                {branch._count.members} Staff
              </span>
            </div>
            <div className="bg-slate-50 rounded-xl px-2.5 py-2 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="font-semibold">
                {branch._count.branchProducts} Produk
              </span>
            </div>
            <div className="bg-slate-50 rounded-xl px-2.5 py-2 flex items-center gap-1.5">
              <ReceiptText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="font-semibold">
                {branch._count.transactions} Trx
              </span>
            </div>
          </div>
        )}

        {/* Baris Tim (Avatar Stack) */}
        <button
          type="button"
          onClick={() => onOpenManageTeam(branch)}
          className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50/80 hover:bg-slate-100 border border-slate-200/60 transition-colors cursor-pointer group text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {isLoadingMembers ? (
              <div className="h-7 w-24 rounded-lg bg-slate-200/70 animate-pulse" />
            ) : branchMembers.length === 0 ? (
              <span className="text-xs text-slate-400">Belum ada staff</span>
            ) : (
              <>
                <div className="flex -space-x-2 overflow-hidden">
                  {visibleAvatars.map((member) => {
                    const lastAuth = member.authentications?.[0];
                    const isOnline =
                      lastAuth &&
                      !lastAuth.revokedAt &&
                      new Date(lastAuth.expiresAt) > new Date();

                    return (
                      <div
                        key={member.id}
                        title={`${member.name}${isOnline ? " (Online)" : ""}`}
                        className="relative inline-flex items-center justify-center w-7 h-7 rounded-full bg-neutral-800 text-white text-[10px] font-bold ring-2 ring-white uppercase"
                      >
                        {member.name.slice(0, 2)}
                        {isOnline && (
                          <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-500 ring-1 ring-white" />
                        )}
                      </div>
                    );
                  })}
                  {extraCount > 0 && (
                    <div className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold ring-2 ring-white">
                      +{extraCount}
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-semibold text-neutral-900 truncate">
                    Tim &amp; Aktivitas
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {onlineCount > 0 ? (
                      <span className="text-emerald-600 font-semibold">
                        {onlineCount} sedang online
                      </span>
                    ) : (
                      `${branchMembers.length} anggota terdaftar`
                    )}
                  </p>
                </div>
              </>
            )}
          </div>

          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-600 group-hover:text-neutral-900 shrink-0">
            <span>Kelola</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </button>
      </div>

      {/* Footer Aksi Cabang */}
      {isOrgAdmin && (
        <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onEditBranch(branch)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-neutral-800 bg-neutral-100 hover:bg-neutral-200 transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>
          <button
            type="button"
            onClick={() => onDeleteBranch(branch)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Hapus</span>
          </button>
        </div>
      )}
    </div>
  );
}
