"use client";

import React, { useState, useMemo, useEffect } from "react";
import { UserPlus, Store } from "lucide-react";
import { useBranchMembers, useBranchAuthLogs } from "@/hooks/useMembers";
import { UserState } from "@/types/navigationTypes";
import MemberStatsCards from "./MemberStatsCards";
import MemberCardList, { MemberRoleFilter } from "./MemberCardList";
import AuthActivityLogsCard from "./AuthActivityLogsCard";
import { BranchOption } from "@/types/posTypes";
import AddMemberModal from "./AddCashierModal";

interface MembersWorkspaceProps {
  branches?: BranchOption[];
}

function getStoredUser(): UserState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("user") || sessionStorage.getItem("user");
    return raw ? (JSON.parse(raw) as UserState) : null;
  } catch {
    return null;
  }
}

export default function MembersWorkspace({
  branches = [],
}: MembersWorkspaceProps) {
  const [currentUser, setCurrentUser] = useState<UserState | null>(null);
  const [isUserLoaded, setIsUserLoaded] = useState(false);

  const [adminSelectedBranchId, setAdminSelectedBranchId] =
    useState<string>("");

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<MemberRoleFilter>("ALL");
  const [logPage, setLogPage] = useState(1);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  useEffect(() => {
    setCurrentUser(getStoredUser());
    setIsUserLoaded(true);
  }, []);

  const orgRole =
    currentUser?.organizationMemberships?.[0]?.role ||
    currentUser?.organizations?.[0]?.role;
  const isOrgAdmin = orgRole === "OWNER" || orgRole === "ADMIN";

  const userBranchMembership =
    currentUser?.branchMemberships?.[0] || currentUser?.branches?.[0];
  const managerBranchId = userBranchMembership?.branch?.id;
  const managerBranchName = userBranchMembership?.branch?.name || "Cabang Anda";

  const effectiveBranchId = isOrgAdmin
    ? adminSelectedBranchId || undefined
    : managerBranchId;

  const isQueryEnabled =
    isUserLoaded && (isOrgAdmin || Boolean(managerBranchId));

  const { data: members = [], isLoading: isLoadingMembers } = useBranchMembers(
    effectiveBranchId,
    isQueryEnabled,
  );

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

  // Kumpulkan daftar cabang dari prop branches atau dari data member yang tampil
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
      const mOrgRole = (member as any).organizationMemberships?.[0]?.role;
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

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/80 rounded-2xl p-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 text-neutral-900 text-xs font-semibold">
            <Store className="w-3.5 h-3.5" />
            {isOrgAdmin ? (
              <select
                value={adminSelectedBranchId}
                onChange={(e) => {
                  setAdminSelectedBranchId(e.target.value);
                  setLogPage(1);
                }}
                className="bg-transparent font-semibold text-neutral-900 focus:outline-none cursor-pointer"
              >
                <option value="">Semua Cabang</option>
                {availableBranches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            ) : (
              <span>{managerBranchName}</span>
            )}
          </div>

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
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#222222] hover:bg-black rounded-xl shadow-xs transition-colors shrink-0 cursor-pointer"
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
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <MemberCardList
          members={filteredMembers}
          isLoading={isLoadingMembers}
          isOrgAdmin={isOrgAdmin}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          roleFilter={roleFilter}
          onRoleFilterChange={setRoleFilter}
        />

        <AuthActivityLogsCard
          logs={authLogs}
          isLoading={isLoadingLogs}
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
        defaultSelectedBranchId={adminSelectedBranchId || undefined}
      />
    </div>
  );
}
