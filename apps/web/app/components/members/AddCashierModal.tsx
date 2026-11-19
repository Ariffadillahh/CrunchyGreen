"use client";

import React, { useState, useEffect } from "react";
import { User, Mail, Lock, Eye, EyeOff, Store, Shield } from "lucide-react";
import { BaseModal } from "@/app/components/ui/BaseModal";
import { useRegisterMember } from "@/hooks/useMembers";
import { RegisterMemberPayload } from "@/types/memberTypes";

export interface BranchOption {
  id: string;
  name: string;
}

interface AddMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  isOrgAdmin: boolean;
  lockedBranchId?: string;
  lockedBranchName?: string;
  branches?: BranchOption[];
  defaultSelectedBranchId?: string;
}

export default function AddMemberModal({
  isOpen,
  onClose,
  isOrgAdmin,
  lockedBranchId,
  lockedBranchName,
  branches = [],
  defaultSelectedBranchId,
}: AddMemberModalProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [selectedRole, setSelectedRole] = useState<
    "CASHIER" | "BRANCH_MANAGER" | "ADMIN"
  >("CASHIER");
  const [selectedBranchId, setSelectedBranchId] = useState<string>("");

  useEffect(() => {
    if (isOpen) {
      setSelectedRole("CASHIER");
      if (!isOrgAdmin) {
        setSelectedBranchId(lockedBranchId || "");
      } else {
        setSelectedBranchId(defaultSelectedBranchId || branches[0]?.id || "");
      }
    }
  }, [isOpen, isOrgAdmin, lockedBranchId, defaultSelectedBranchId, branches]);

  const { mutate: registerMember, isPending } = useRegisterMember();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const payload: RegisterMemberPayload =
      selectedRole === "ADMIN"
        ? {
            name,
            email,
            password,
            organizationRole: "ADMIN",
          }
        : {
            name,
            email,
            password,
            branchId: isOrgAdmin ? selectedBranchId : lockedBranchId,
            branchRole: isOrgAdmin ? selectedRole : "CASHIER",
          };

    registerMember(payload, {
      onSuccess: () => {
        setName("");
        setEmail("");
        setPassword("");
        onClose();
      },
    });
  };
  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={isOrgAdmin ? "Tambah Anggota Tim" : "Tambah Cashier Baru"}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Pilihan Role & Cabang */}
        {isOrgAdmin ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block mb-1.5 text-xs font-semibold text-slate-700">
                Role Akun
              </label>
              <div className="relative">
                <Shield className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <select
                  value={selectedRole}
                  onChange={(e) =>
                    setSelectedRole(
                      e.target.value as "CASHIER" | "BRANCH_MANAGER" | "ADMIN",
                    )
                  }
                  className="w-full pl-9 pr-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900 cursor-pointer"
                >
                  <option value="CASHIER">Cashier</option>
                  <option value="BRANCH_MANAGER">Branch Manager</option>
                  <option value="ADMIN">Admin Organisasi</option>
                </select>
              </div>
            </div>

            {selectedRole !== "ADMIN" && (
              <div>
                <label className="block mb-1.5 text-xs font-semibold text-slate-700">
                  Pilih Cabang
                </label>
                <div className="relative">
                  <Store className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={selectedBranchId}
                    onChange={(e) => setSelectedBranchId(e.target.value)}
                    required
                    className="w-full pl-9 pr-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900 cursor-pointer"
                  >
                    {branches.map((branch) => (
                      <option key={branch.id} value={branch.id}>
                        {branch.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-neutral-100 border border-slate-200/70">
            <div className="flex items-center gap-2 text-xs font-semibold text-neutral-900">
              <Store className="w-4 h-4 text-neutral-700" />
              <span>{lockedBranchName}</span>
            </div>
            <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-[#222222] text-white rounded-md">
              CASHIER
            </span>
          </div>
        )}

        {/* Nama Lengkap */}
        <div>
          <label className="block mb-1.5 text-xs font-semibold text-slate-700">
            Nama Lengkap
          </label>
          <div className="relative">
            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Budi Santoso"
              required
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900 transition-all"
            />
          </div>
        </div>

        {/* Email */}
        <div>
          <label className="block mb-1.5 text-xs font-semibold text-slate-700">
            Email Login
          </label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staf@crunchygreen.id"
              required
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900 transition-all"
            />
          </div>
        </div>

        {/* Password */}
        <div>
          <label className="block mb-1.5 text-xs font-semibold text-slate-700">
            Password Awal
          </label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              minLength={6}
              required
              className="w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900 transition-all"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-neutral-900 cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-[#222222] hover:bg-black rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isPending ? "Menyimpan..." : "Simpan Anggota"}
          </button>
        </div>
      </form>
    </BaseModal>
  );
}
