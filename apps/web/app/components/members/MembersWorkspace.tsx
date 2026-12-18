"use client";

import React, { useState, useMemo, useSyncExternalStore } from "react";
import {
  UserPlus,
  Store,
  Loader2,
  AlertTriangle,
  Trash2,
  Check,
} from "lucide-react";
import {
  useBranchMembers,
  useBranchAuthLogs,
  useUpdateMemberRole,
  useDeleteMember,
} from "@/hooks/useMembers";
import { UserState } from "@/types/navigationTypes";
import MemberStatsCards from "./MemberStatsCards";
import MemberCardList, { MemberRoleFilter } from "./MemberCardList";
import AuthActivityLogsCard from "./AuthActivityLogsCard";
import { BranchOption } from "@/types/posTypes";
import AddMemberModal from "./AddCashierModal";
import { BranchMemberItem } from "@/types/memberTypes";
import { BaseModal } from "../ui/BaseModal";
import HoldButton from "../ui/HoldButton";
import toast from "react-hot-toast";
import { readBranchId, readUser } from "@/lib/authStorage";

interface MembersWorkspaceProps {
  branches?: BranchOption[];
  isLoadingBranches?: boolean;
}

interface MemberWithOrgRoles {
  organizationMemberships?: { role?: string }[];
}

const emptySubscribe = () => () => {};
let cachedUserKey: string | null = null;
let cachedUserSnapshot: UserState | null = null;

function getStoredUserSnapshot(): UserState | null {
  if (typeof window === "undefined") return null;
  const user = readUser<UserState>();
  const key = user ? JSON.stringify(user) : null;
  if (key === cachedUserKey) {
    return cachedUserSnapshot;
  }
  cachedUserKey = key;
  cachedUserSnapshot = user;
  return cachedUserSnapshot;
}

export default function MembersWorkspace({
  branches = [],
  isLoadingBranches = false,
}: MembersWorkspaceProps) {
  const currentUser = useSyncExternalStore(
    emptySubscribe,
    getStoredUserSnapshot,
    () => null,
  );
  const storedBranchId = useSyncExternalStore(
    emptySubscribe,
    () => readBranchId() ?? "",
    () => "",
  );
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const [adminSelectedBranchId, setAdminSelectedBranchId] =
    useState<string>("");

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<MemberRoleFilter>("ALL");
  const [logPage, setLogPage] = useState(1);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const [editingMember, setEditingMember] = useState<BranchMemberItem | null>(
    null,
  );
  const [selectedRoleType, setSelectedRoleType] = useState<
    "ADMIN" | "BRANCH_MANAGER" | "CASHIER"
  >("CASHIER");
  const [selectedTargetBranchId, setSelectedTargetBranchId] =
    useState<string>("");
  const [deletingMember, setDeletingMember] = useState<BranchMemberItem | null>(
    null,
  );

  const updateRoleMutation = useUpdateMemberRole();
  const deleteMemberMutation = useDeleteMember();

  const orgRole =
    currentUser?.organizationMemberships?.[0]?.role ||
    currentUser?.organizations?.[0]?.role;
  const isOrgAdmin = orgRole === "OWNER" || orgRole === "ADMIN";

  const userBranchMembership =
    currentUser?.branchMemberships?.[0] || currentUser?.branches?.[0];
  const managerBranchId = storedBranchId || userBranchMembership?.branch?.id;
  const managerBranchName = userBranchMembership?.branch?.name || "Cabang Anda";

  const resolvedAdminBranchId = useMemo(() => {
    if (branches.length === 0) return "";
    const exists = branches.some((b) => b.id === adminSelectedBranchId);
    return exists ? adminSelectedBranchId : branches[0].id;
  }, [branches, adminSelectedBranchId]);

  const effectiveBranchId = isOrgAdmin
    ? resolvedAdminBranchId || undefined
    : managerBranchId;

  const isQueryEnabled = isHydrated && Boolean(effectiveBranchId);

  const {
    data: members = [],
    isLoading: isLoadingMembers,
    isFetching: isFetchingMembers,
  } = useBranchMembers(effectiveBranchId, isQueryEnabled);

  const {
    data: authLogsData,
    isLoading: isLoadingLogs,
    isFetching: isFetchingLogs,
  } = useBranchAuthLogs(effectiveBranchId, logPage, 10, isQueryEnabled);

  const authLogs = authLogsData?.logs ?? [];
  const pagination = authLogsData?.pagination ?? {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  };

  const availableBranches = useMemo<BranchOption[]>(() => {
    if (branches.length > 0) return branches;
    const map = new Map<string, string>();
    members.forEach((m) => {
      const b = m.branchMemberships?.[0]?.branch;
      if (b?.id && b?.name) map.set(b.id, b.name);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [branches, members]);

  const filteredMembers = useMemo(() => {
    return members.filter((member) => {
      const mOrgRole = (member as MemberWithOrgRoles)
        .organizationMemberships?.[0]?.role;
      const mBranchRole = member.branchMemberships?.[0]?.role;

      const matchRole =
        roleFilter === "ALL"
          ? true
          : roleFilter === "ORG_ADMIN"
            ? mOrgRole === "OWNER" || mOrgRole === "ADMIN"
            : mBranchRole === roleFilter;

      const q = searchQuery.trim().toLowerCase();
      const matchSearch =
        !q ||
        member.name.toLowerCase().includes(q) ||
        member.email.toLowerCase().includes(q);

      return matchRole && matchSearch;
    });
  }, [members, roleFilter, searchQuery]);

  const stats = useMemo(() => {
    const total = members.length;
    const cashiers = members.filter(
      (m) => m.branchMemberships?.[0]?.role === "CASHIER",
    ).length;
    const activeOnline = members.filter((m) => {
      const lastAuth = m.authentications?.[0];
      return (
        lastAuth &&
        !lastAuth.revokedAt &&
        new Date(lastAuth.expiresAt) > new Date()
      );
    }).length;

    return { total, cashiers, activeOnline };
  }, [members]);

  const handleOpenEditRole = (member: BranchMemberItem) => {
    const currentOrgRole = member.organizationMemberships?.[0]?.role;
    const currentBranchMembership = member.branchMemberships?.[0];

    if (currentOrgRole === "ADMIN" || currentOrgRole === "OWNER") {
      setSelectedRoleType("ADMIN");
    } else if (currentBranchMembership?.role === "BRANCH_MANAGER") {
      setSelectedRoleType("BRANCH_MANAGER");
    } else {
      setSelectedRoleType("CASHIER");
    }

    setSelectedTargetBranchId(
      currentBranchMembership?.branch?.id ||
        effectiveBranchId ||
        availableBranches[0]?.id ||
        "",
    );
    setEditingMember(member);
  };

  const handleConfirmUpdateRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;

    const payload =
      selectedRoleType === "ADMIN"
        ? { organizationRole: "ADMIN" as const }
        : {
            branchId: isOrgAdmin ? selectedTargetBranchId : managerBranchId,
            branchRole: selectedRoleType,
          };

    updateRoleMutation.mutate(
      { userId: editingMember.id, payload },
      {
        onSuccess: () => {
          setEditingMember(null);
        },
      },
    );
  };

  const handleConfirmDeleteMember = () => {
    if (!deletingMember) return;

    deleteMemberMutation.mutate(deletingMember.id, {
      onSuccess: () => {
        setDeletingMember(null);
      },
    });
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/80 rounded-2xl p-5">
        <div className="space-y-1">
          {isLoadingBranches && isOrgAdmin ? (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-neutral-100 animate-pulse">
              <div className="w-3.5 h-3.5 rounded bg-neutral-300" />
              <div className="w-28 h-3 rounded bg-neutral-300" />
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 text-neutral-900 text-xs font-semibold">
              <Store className="w-3.5 h-3.5" />
              {isOrgAdmin ? (
                <select
                  value={resolvedAdminBranchId}
                  onChange={(e) => {
                    setAdminSelectedBranchId(e.target.value);
                    setLogPage(1);
                  }}
                  disabled={availableBranches.length === 0}
                  className="bg-transparent font-semibold text-neutral-900 focus:outline-none cursor-pointer disabled:cursor-not-allowed"
                >
                  {availableBranches.length === 0 ? (
                    <option value="">Belum ada cabang</option>
                  ) : (
                    availableBranches.map((branch) => (
                      <option key={branch.id} value={branch.id}>
                        {branch.name}
                      </option>
                    ))
                  )}
                </select>
              ) : (
                <span>{managerBranchName}</span>
              )}
            </div>
          )}

          <h1 className="text-lg sm:text-xl font-bold text-neutral-900 tracking-tight pt-1">
            {isOrgAdmin
              ? "Tim & Aktivitas Organisasi"
              : "Tim & Aktivitas Cabang"}
          </h1>
          <p className="text-xs text-slate-500">
            {isOrgAdmin
              ? "Kelola akun admin, branch manager, dan kasir serta pantau riwayat login dan logout seluruh pengguna."
              : "Kelola akun kasir di cabang Anda serta pantau riwayat aktivitas login dan logout staf secara langsung."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAddModalOpen(true)}
          disabled={isOrgAdmin && !resolvedAdminBranchId}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#222222] hover:bg-black rounded-xl shadow-xs transition-colors shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <UserPlus className="w-4 h-4" />
          <span>{isOrgAdmin ? "Tambah Member" : "Tambah Cashier"}</span>
        </button>
      </div>

      <MemberStatsCards
        total={stats.total}
        cashiers={stats.cashiers}
        activeOnline={stats.activeOnline}
        isOrgAdmin={isOrgAdmin}
        isLoading={isLoadingBranches || isLoadingMembers || isFetchingMembers}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <MemberCardList
          members={filteredMembers}
          isLoading={isLoadingBranches || isLoadingMembers || isFetchingMembers}
          isOrgAdmin={isOrgAdmin}
          currentUserId={currentUser?.id}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          roleFilter={roleFilter}
          onRoleFilterChange={setRoleFilter}
          onEditRole={handleOpenEditRole}
          onDeleteMember={(member) => setDeletingMember(member)}
        />

        <AuthActivityLogsCard
          logs={authLogs}
          isLoading={isLoadingBranches || isLoadingLogs || isFetchingLogs}
          isFetching={isFetchingLogs}
          pagination={pagination}
          onPageChange={setLogPage}
        />
      </div>

      <AddMemberModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setLogPage(1);
        }}
        isOrgAdmin={isOrgAdmin}
        lockedBranchId={managerBranchId}
        lockedBranchName={managerBranchName}
        branches={availableBranches}
        defaultSelectedBranchId={resolvedAdminBranchId || undefined}
      />

      <BaseModal
        isOpen={Boolean(editingMember)}
        onClose={() => setEditingMember(null)}
        title="Ubah Role Anggota"
      >
        {editingMember && (
          <form onSubmit={handleConfirmUpdateRole} className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <p className="text-xs font-bold text-neutral-900">
                {editingMember.name}
              </p>
              <p className="text-[11px] text-slate-500">
                {editingMember.email}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Pilih Role Baru
              </label>
              <select
                value={selectedRoleType}
                onChange={(e) =>
                  setSelectedRoleType(
                    e.target.value as "ADMIN" | "BRANCH_MANAGER" | "CASHIER",
                  )
                }
                disabled={!isOrgAdmin}
                className="w-full h-10 px-3 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-neutral-900 disabled:bg-slate-100 disabled:text-slate-500"
              >
                {isOrgAdmin && (
                  <>
                    <option value="ADMIN">Admin Organisasi</option>
                    <option value="BRANCH_MANAGER">Branch Manager</option>
                  </>
                )}
                <option value="CASHIER">Cashier</option>
              </select>
              {!isOrgAdmin && (
                <p className="text-[11px] text-slate-400 mt-1">
                  Branch Manager hanya dapat menetapkan role Cashier.
                </p>
              )}
            </div>

            {selectedRoleType !== "ADMIN" && isOrgAdmin && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Penempatan Cabang
                </label>
                <select
                  required
                  value={selectedTargetBranchId}
                  onChange={(e) => setSelectedTargetBranchId(e.target.value)}
                  className="w-full h-10 px-3 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-neutral-900"
                >
                  {availableBranches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200/80 rounded-xl p-2.5">
              Mengubah role akan otomatis mengeluarkan sesi login pengguna ini
              agar hak akses barunya langsung diterapkan.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="px-4 h-9 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={updateRoleMutation.isPending}
                className="flex items-center gap-1.5 px-4 h-9 text-xs font-semibold text-white bg-[#222222] hover:bg-neutral-800 rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
              >
                {updateRoleMutation.isPending && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>Simpan Role</span>
              </button>
            </div>
          </form>
        )}
      </BaseModal>

      {/* Modal Konfirmasi Hapus Anggota */}
      <BaseModal
        isOpen={Boolean(deletingMember)}
        onClose={() => setDeletingMember(null)}
        title="Hapus Anggota"
      >
        {deletingMember && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200/80">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs font-bold text-rose-900">
                  Yakin ingin menghapus {deletingMember.name}?
                </p>
                <p className="text-[11px] text-rose-700 leading-relaxed">
                  Akun{" "}
                  <span className="font-semibold">{deletingMember.email}</span>{" "}
                  akan dinonaktifkan dan dikeluarkan dari seluruh sesi aktif.
                  Riwayat transaksi sebelumnya tetap tersimpan.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingMember(null)}
                className="px-4 h-9 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Batal
              </button>
              <HoldButton
                size="sm"
                radius={12}
                holdTime={1400}
                resetAfter={0}
                disabled={deleteMemberMutation.isPending}
                backgroundColor="#222222"
                fillColor="#e11d48"
                textColor="#ffffff"
                fillTextColor="#ffffff"
                icon={
                  deleteMemberMutation.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )
                }
                doneIcon={<Check className="w-3.5 h-3.5" />}
                doneLabel={
                  deleteMemberMutation.isPending ? "Menghapus..." : "Terhapus"
                }
                onTap={() =>
                  toast("Tekan dan tahan tombol untuk menghapus anggota", {
                    icon: "👆",
                  })
                }
                onHold={handleConfirmDeleteMember}
                className="text-xs font-semibold"
              >
                {deleteMemberMutation.isPending
                  ? "Menghapus..."
                  : "Tahan untuk Hapus"}
              </HoldButton>
            </div>
          </div>
        )}
      </BaseModal>
    </div>
  );
}
