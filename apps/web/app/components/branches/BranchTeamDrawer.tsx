"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import {
  X,
  Users,
  Activity,
  UserPlus,
  Search,
  ShieldCheck,
  Trash2,
  Loader2,
  AlertTriangle,
  Check,
  Building2,
} from "lucide-react";
import {
  useBranchMembers,
  useBranchAuthLogs,
  useUpdateMemberRole,
  useDeleteMember,
} from "@/hooks/useMembers";
import { BranchItem } from "@/services/branchService";
import { BranchMemberItem } from "@/types/memberTypes";
import { BranchOption } from "@/types/posTypes";
import { BaseModal } from "@/app/components/ui/BaseModal";
import HoldButton from "@/app/components/ui/HoldButton";
import AuthActivityLogsCard from "@/app/components/members/AuthActivityLogsCard";

interface BranchTeamDrawerProps {
  branch: BranchItem | null;
  onClose: () => void;
  isHydrated: boolean;
  isOrgAdmin: boolean;
  currentUserId?: string;
  branchOptions: BranchOption[];
  onOpenAddStaff: (branchId: string) => void;
}

export default function BranchTeamDrawer({
  branch,
  onClose,
  isHydrated,
  isOrgAdmin,
  currentUserId,
  branchOptions,
  onOpenAddStaff,
}: BranchTeamDrawerProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  const [activeTab, setActiveTab] = useState<"MEMBERS" | "LOGS">("MEMBERS");
  const [memberSearch, setMemberSearch] = useState("");
  const [logPage, setLogPage] = useState(1);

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

  useEffect(() => {
    if (!branch) return;
    const raf = requestAnimationFrame(() => {
      setIsVisible(true);
    });
    return () => cancelAnimationFrame(raf);
  }, [branch]);

  const handleSmoothClose = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    setIsVisible(false);
    setTimeout(() => {
      setIsClosing(false);
      onClose();
    }, 280);
  }, [isClosing, onClose]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && branch && !editingMember && !deletingMember) {
        handleSmoothClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [branch, editingMember, deletingMember, handleSmoothClose]);

  const { data: members = [], isLoading: isLoadingMembers } = useBranchMembers(
    branch?.id,
    isHydrated && Boolean(branch?.id),
  );

  const {
    data: authLogsData,
    isLoading: isLoadingLogs,
    isFetching: isFetchingLogs,
  } = useBranchAuthLogs(
    branch?.id,
    logPage,
    10,
    isHydrated && Boolean(branch?.id) && activeTab === "LOGS",
  );

  const updateRoleMutation = useUpdateMemberRole();
  const deleteMemberMutation = useDeleteMember();

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q),
    );
  }, [members, memberSearch]);

  const onlineCount = useMemo(() => {
    return members.filter((m) => {
      const lastAuth = m.authentications?.[0];
      return (
        lastAuth &&
        !lastAuth.revokedAt &&
        new Date(lastAuth.expiresAt) > new Date()
      );
    }).length;
  }, [members]);

  const handleOpenEditRole = (member: BranchMemberItem) => {
    if (!branch) return;
    const currentOrgRole = member.organizationMemberships?.[0]?.role;
    const currentBranchMembership = member.branchMemberships?.find(
      (bm) => bm.branch?.id === branch.id,
    );

    if (currentOrgRole === "ADMIN" || currentOrgRole === "OWNER") {
      setSelectedRoleType("ADMIN");
    } else if (currentBranchMembership?.role === "BRANCH_MANAGER") {
      setSelectedRoleType("BRANCH_MANAGER");
    } else {
      setSelectedRoleType("CASHIER");
    }

    setSelectedTargetBranchId(branch.id);
    setEditingMember(member);
  };

  const handleConfirmUpdateRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;

    const payload =
      selectedRoleType === "ADMIN"
        ? { organizationRole: "ADMIN" as const }
        : {
            branchId: selectedTargetBranchId,
            branchRole: selectedRoleType,
          };

    updateRoleMutation.mutate(
      { userId: editingMember.id, payload },
      { onSuccess: () => setEditingMember(null) },
    );
  };

  const handleConfirmDeleteMember = () => {
    if (!deletingMember) return;
    deleteMemberMutation.mutate(deletingMember.id, {
      onSuccess: () => setDeletingMember(null),
    });
  };

  if (!branch || typeof document === "undefined") return null;

  const hasInternalModal = Boolean(editingMember || deletingMember);

  return createPortal(
    <>
      <div
        onClick={handleSmoothClose}
        className={`fixed inset-0 w-screen h-dvh ${
          hasInternalModal ? "z-[55]" : "z-30"
        } bg-black/40 backdrop-blur-[1px] transition-opacity duration-300 ease-out ${
          isVisible && !isClosing ? "opacity-100" : "opacity-0"
        }`}
      />

      <aside
        className={`fixed top-0 right-0 bottom-0 h-dvh ${
          hasInternalModal ? "z-[60]" : "z-40"
        } w-full max-w-lg bg-white border-l border-slate-200 shadow-2xl flex flex-col transform transition-transform duration-300 ease-out ${
          isVisible && !isClosing ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="h-16 px-4 sm:px-5 border-b border-slate-200 flex items-center justify-between gap-2.5 shrink-0 bg-white">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono font-bold rounded-md bg-slate-100 text-slate-700 shrink-0 whitespace-nowrap">
              <Building2 className="w-3 h-3 shrink-0" />
              {branch.code}
            </span>
            <h2 className="text-sm sm:text-base font-bold text-neutral-900 truncate">
              {branch.name}
            </h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-50 text-emerald-700 shrink-0 whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              {onlineCount} Online
            </span>
          </div>

          <button
            type="button"
            onClick={handleSmoothClose}
            className="p-2 rounded-xl text-slate-500 hover:text-neutral-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            aria-label="Tutup Drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 sm:px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 bg-slate-200/70 p-1 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab("MEMBERS")}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === "MEMBERS"
                  ? "bg-[#222222] text-white"
                  : "text-slate-600 hover:text-neutral-900"
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>Anggota ({members.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("LOGS")}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === "LOGS"
                  ? "bg-[#222222] text-white"
                  : "text-slate-600 hover:text-neutral-900"
              }`}
            >
              <Activity className="w-3.5 h-3.5 shrink-0" />
              <span>Log Auth</span>
            </button>
          </div>

          {activeTab === "MEMBERS" && (
            <button
              type="button"
              onClick={() => onOpenAddStaff(branch.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold whitespace-nowrap text-white bg-[#222222] hover:bg-black transition-colors cursor-pointer shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              <span>Tambah Staff</span>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {activeTab === "MEMBERS" ? (
            <div className="space-y-3">
              {members.length > 0 && (
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Cari nama atau email staff..."
                    className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
                  />
                </div>
              )}

              {isLoadingMembers ? (
                <div className="space-y-2.5">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-16 rounded-2xl bg-slate-100 animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredMembers.length === 0 ? (
                <div className="py-12 text-center bg-slate-50 rounded-2xl border border-slate-200/60">
                  <p className="text-xs font-semibold text-neutral-900">
                    {memberSearch
                      ? "Staff tidak ditemukan"
                      : "Belum ada staff di cabang ini"}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {memberSearch
                      ? "Coba kata kunci pencarian lain."
                      : "Klik tombol Tambah Staff di atas untuk menambahkan anggota."}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredMembers.map((member) => {
                    const membership = member.branchMemberships?.find(
                      (bm) => bm.branch?.id === branch.id,
                    );
                    const mOrgRole = member.organizationMemberships?.[0]?.role;

                    const roleLabel =
                      mOrgRole === "OWNER"
                        ? "Owner"
                        : mOrgRole === "ADMIN"
                          ? "Admin"
                          : membership?.role === "BRANCH_MANAGER"
                            ? "Branch Manager"
                            : "Cashier";

                    const lastAuth = member.authentications?.[0];
                    const isOnline =
                      lastAuth &&
                      !lastAuth.revokedAt &&
                      new Date(lastAuth.expiresAt) > new Date();

                    return (
                      <div
                        key={member.id}
                        className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border border-slate-200 hover:border-slate-300 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative shrink-0">
                            <div className="w-10 h-10 rounded-full bg-neutral-900 text-white text-xs font-bold flex items-center justify-center uppercase">
                              {member.name.slice(0, 2)}
                            </div>
                            <span
                              className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-white ${
                                isOnline ? "bg-emerald-500" : "bg-slate-300"
                              }`}
                            />
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="text-xs font-bold text-neutral-900 truncate">
                                {member.name}
                              </p>
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[10px] font-semibold text-slate-700 whitespace-nowrap">
                                {roleLabel}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">
                              {member.email}
                            </p>
                          </div>
                        </div>

                        {member.id !== currentUserId && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              title="Ubah Role"
                              onClick={() => handleOpenEditRole(member)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap text-neutral-800 bg-neutral-100 hover:bg-neutral-200 transition-colors cursor-pointer"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                              <span>Role</span>
                            </button>
                            <button
                              type="button"
                              title="Hapus Staff"
                              onClick={() => setDeletingMember(member)}
                              className="p-2 rounded-xl text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <AuthActivityLogsCard
              logs={authLogsData?.logs ?? []}
              isLoading={isLoadingLogs}
              isFetching={isFetchingLogs}
              pagination={
                authLogsData?.pagination ?? {
                  page: 1,
                  limit: 10,
                  total: 0,
                  totalPages: 1,
                }
              }
              onPageChange={setLogPage}
            />
          )}
        </div>
      </aside>

      <BaseModal
        isOpen={Boolean(editingMember)}
        onClose={() => setEditingMember(null)}
        title="Ubah Role Anggota"
      >
        {editingMember && (
          <form onSubmit={handleConfirmUpdateRole} className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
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
                  {branchOptions.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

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

      <BaseModal
        isOpen={Boolean(deletingMember)}
        onClose={() => setDeletingMember(null)}
        title="Hapus Anggota"
      >
        {deletingMember && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs font-bold text-rose-900">
                  Yakin ingin menghapus {deletingMember.name}?
                </p>
                <p className="text-[11px] text-rose-700 leading-relaxed">
                  Akun{" "}
                  <span className="font-semibold">{deletingMember.email}</span>{" "}
                  akan dinonaktifkan dan dikeluarkan dari seluruh sesi aktif.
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
                className="text-xs font-semibold whitespace-nowrap"
              >
                {deleteMemberMutation.isPending
                  ? "Menghapus..."
                  : "Tahan untuk Hapus"}
              </HoldButton>
            </div>
          </div>
        )}
      </BaseModal>
    </>,
    document.body,
  );
}
