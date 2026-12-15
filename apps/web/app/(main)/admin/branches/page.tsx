"use client";

import React, { useState, useMemo, useSyncExternalStore } from "react";
import { Building2, Plus, Search, Users, UserPlus } from "lucide-react";
import { useBranches } from "@/hooks/useBranches";
import { BranchItem } from "@/services/branchService";
import { UserState } from "@/types/navigationTypes";
import AddMemberModal from "@/app/components/members/AddCashierModal";
import BranchCard from "@/app/components/branches/BranchCard";
import BranchTeamDrawer from "@/app/components/branches/BranchTeamDrawer";
import BranchFormModals from "@/app/components/branches/BranchFormModals";

const emptySubscribe = () => () => {};
let cachedUserRaw: string | null = null;
let cachedUserSnapshot: UserState | null = null;

function getStoredUserSnapshot(): UserState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("user") || sessionStorage.getItem("user");
    if (raw === cachedUserRaw) return cachedUserSnapshot;
    cachedUserRaw = raw;
    cachedUserSnapshot = raw ? (JSON.parse(raw) as UserState) : null;
    return cachedUserSnapshot;
  } catch {
    return null;
  }
}

export default function BranchesPage() {
  const currentUser = useSyncExternalStore(
    emptySubscribe,
    getStoredUserSnapshot,
    () => null,
  );
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const orgRole =
    currentUser?.organizationMemberships?.[0]?.role ||
    currentUser?.organizations?.[0]?.role;
  const isOrgAdmin = orgRole === "OWNER" || orgRole === "ADMIN";

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "ACTIVE" | "INACTIVE"
  >("ALL");

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<BranchItem | null>(null);
  const [deletingBranch, setDeletingBranch] = useState<BranchItem | null>(null);
  const [drawerBranch, setDrawerBranch] = useState<BranchItem | null>(null);
  const [addMemberBranchId, setAddMemberBranchId] = useState<string | null>(
    null,
  );

  const { data: branches = [], isLoading } = useBranches(true);

  const totalStaffCount = useMemo(
    () => branches.reduce((acc, b) => acc + (b._count?.members ?? 0), 0),
    [branches],
  );

  const filteredBranches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return branches.filter((branch) => {
      if (statusFilter === "ACTIVE" && !branch.isActive) return false;
      if (statusFilter === "INACTIVE" && branch.isActive) return false;
      if (!q) return true;

      return (
        branch.name.toLowerCase().includes(q) ||
        branch.code.toLowerCase().includes(q) ||
        (branch.address && branch.address.toLowerCase().includes(q)) ||
        (branch.phone && branch.phone.toLowerCase().includes(q))
      );
    });
  }, [branches, searchQuery, statusFilter]);

  const branchOptions = useMemo(
    () => branches.map((b) => ({ id: b.id, name: b.name })),
    [branches],
  );

  return (
    <div className="space-y-6 pb-20 md:pb-10">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white border border-slate-200/80 rounded-2xl p-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {isLoading ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 animate-pulse">
                <div className="w-3.5 h-3.5 rounded bg-neutral-300" />
                <div className="w-28 h-3 rounded bg-neutral-300" />
              </div>
            ) : (
              <>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 text-neutral-900 text-xs font-semibold whitespace-nowrap">
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Total {branches.length} Cabang</span>
                </div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold whitespace-nowrap">
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>{totalStaffCount} Penugasan Staff</span>
                </div>
              </>
            )}
          </div>

          <h1 className="text-lg lg:text-xl font-bold text-neutral-900 tracking-tight pt-1">
            Manajemen Cabang &amp; Tim
          </h1>
          <p className="text-xs text-slate-500">
            Kelola daftar cabang, penempatan branch manager &amp; kasir, serta
            pantau aktivitas login staf di setiap lokasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAddMemberBranchId(branches[0]?.id ?? "")}
            disabled={branches.length === 0}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs lg:text-sm font-semibold text-neutral-900 bg-neutral-100 hover:bg-neutral-200 rounded-xl whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span>Tambah Staff</span>
          </button>

          {isOrgAdmin && (
            <button
              type="button"
              onClick={() => {
                setEditingBranch(null);
                setIsFormModalOpen(true);
              }}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs lg:text-sm font-semibold text-white bg-[#222222] hover:bg-black rounded-xl whitespace-nowrap transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Tambah Cabang</span>
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200/70 w-fit">
          {(
            [
              { id: "ALL", label: "Semua" },
              { id: "ACTIVE", label: "Aktif" },
              { id: "INACTIVE", label: "Nonaktif" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? "bg-[#222222] text-white"
                  : "text-slate-500 hover:text-neutral-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 lg:max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama cabang, kode, atau alamat..."
            className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-60 rounded-2xl bg-white border border-slate-200/80 animate-pulse"
            />
          ))}
        </div>
      ) : filteredBranches.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center">
          <p className="text-sm font-semibold text-neutral-900">
            Belum ada cabang ditemukan
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Coba ubah kata kunci pencarian atau tambah cabang baru.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredBranches.map((branch) => (
            <BranchCard
              key={branch.id}
              branch={branch}
              isHydrated={isHydrated}
              isOrgAdmin={isOrgAdmin}
              onOpenManageTeam={(b: BranchItem) => setDrawerBranch(b)}
              onEditBranch={(b: BranchItem) => {
                setEditingBranch(b);
                setIsFormModalOpen(true);
              }}
              onDeleteBranch={(b: BranchItem) => setDeletingBranch(b)}
            />
          ))}
        </div>
      )}

      <BranchTeamDrawer
        key={drawerBranch?.id ?? "closed-drawer"}
        branch={drawerBranch}
        onClose={() => setDrawerBranch(null)}
        isHydrated={isHydrated}
        isOrgAdmin={isOrgAdmin}
        currentUserId={currentUser?.id}
        branchOptions={branchOptions}
        onOpenAddStaff={(branchId) => setAddMemberBranchId(branchId)}
      />

      <BranchFormModals
        key={`${isFormModalOpen}-${editingBranch?.id ?? "new"}`}
        isFormOpen={isFormModalOpen}
        editingBranch={editingBranch}
        onCloseForm={() => {
          setIsFormModalOpen(false);
          setEditingBranch(null);
        }}
        deletingBranch={deletingBranch}
        onCloseDelete={() => setDeletingBranch(null)}
      />

      <AddMemberModal
        isOpen={addMemberBranchId !== null}
        onClose={() => setAddMemberBranchId(null)}
        isOrgAdmin={isOrgAdmin}
        lockedBranchId={addMemberBranchId || undefined}
        lockedBranchName={
          branches.find((b) => b.id === addMemberBranchId)?.name
        }
        branches={branchOptions}
        defaultSelectedBranchId={addMemberBranchId || undefined}
      />
    </div>
  );
}
