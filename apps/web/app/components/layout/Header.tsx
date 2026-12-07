"use client";

import { useState, useRef, useEffect } from "react";
import {
  Search,
  Bell,
  UserCog,
  KeyRound,
  LogOut,
  ChevronDown,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import { UserState } from "@/types/navigationTypes";
import { RiMenu2Line } from "react-icons/ri";
import {
  useChangePassword,
  useLogout,
  useUpdateProfile,
} from "@/hooks/useAuth";
import toast from "react-hot-toast";
import { BaseModal } from "../ui/BaseModal";

interface HeaderProps {
  pageTitle: string;
  user: UserState | null;
  displayRole: string;
  unreadCount: number;
  isSidebarCollapsed?: boolean;
  onOpenMobileSidebar: () => void;
  onOpenSearch: () => void;
  onOpenNotif: () => void;
}

export default function Header({
  pageTitle,
  user,
  displayRole,
  unreadCount,
  isSidebarCollapsed = false,
  onOpenMobileSidebar,
  onOpenSearch,
  onOpenNotif,
}: HeaderProps) {
  const dropdownRef = useRef<HTMLDivElement>(null);

  const updateProfileMutation = useUpdateProfile();
  const changePasswordMutation = useChangePassword();
  const logoutMutation = useLogout();

  // Simpan pasangan [userId, state] sehingga otomatis false/null saat user?.id berubah tanpa useEffect
  const [dropdownState, setDropdownState] = useState<{
    userId: string | undefined;
    open: boolean;
  }>({ userId: user?.id, open: false });

  const [modalState, setModalState] = useState<{
    userId: string | undefined;
    type: "profile" | "password" | null;
  }>({ userId: user?.id, type: null });

  const isDropdownOpen =
    dropdownState.userId === user?.id ? dropdownState.open : false;
  const activeModal = modalState.userId === user?.id ? modalState.type : null;

  const setIsDropdownOpen = (
    updater: boolean | ((prev: boolean) => boolean),
  ) => {
    setDropdownState((prev) => {
      const currentOpen = prev.userId === user?.id ? prev.open : false;
      const nextOpen =
        typeof updater === "function" ? updater(currentOpen) : updater;
      return { userId: user?.id, open: nextOpen };
    });
  };

  const setActiveModal = (type: "profile" | "password" | null) => {
    setModalState({ userId: user?.id, type });
  };

  // State Form Edit Profil
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");

  // State Form Ganti Password
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showOldPass, setShowOldPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);

  const initials = user?.name
    ? user.name
        .trim()
        .split(/\s+/)
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "U";

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (logoutMutation.isPending) return;

      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setDropdownState((prev) => ({ ...prev, open: false }));
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [logoutMutation.isPending]);

  const openProfileModal = () => {
    if (logoutMutation.isPending) return;
    setIsDropdownOpen(false);
    setName(user?.name || "");
    setEmail(user?.email || "");
    setActiveModal("profile");
  };

  const openPasswordModal = () => {
    if (logoutMutation.isPending) return;
    setIsDropdownOpen(false);
    setOldPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setShowOldPass(false);
    setShowNewPass(false);
    setActiveModal("password");
  };

  const handleUpdateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfileMutation.mutate(
      {
        name: name.trim(),
        email: email.trim() || undefined,
      },
      {
        onSuccess: () => {
          setActiveModal(null);
        },
      },
    );
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 8) {
      toast.error("Password baru minimal 8 karakter.");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("Konfirmasi password baru tidak cocok.");
      return;
    }

    changePasswordMutation.mutate(
      { oldPassword, newPassword },
      {
        onSuccess: () => {
          setActiveModal(null);
        },
      },
    );
  };

  const handleLogout = () => {
    if (logoutMutation.isPending) return;
    logoutMutation.mutate(undefined, {
      onSettled: () => {
        setIsDropdownOpen(false);
        setActiveModal(null);
      },
    });
  };

  return (
    <>
      <header
        className={`fixed top-0 right-0 left-0 h-16 bg-white/95 backdrop-blur-xs px-5 lg:px-7 flex items-center justify-between gap-3 z-30 border-b border-slate-200/80 transition-all duration-300 ease-in-out ${
          isSidebarCollapsed ? "md:left-20" : "md:left-60"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200/80 text-slate-700 hover:bg-slate-50 hover:text-neutral-900 md:hidden shrink-0 transition-colors"
            aria-label="Buka Menu Sidebar"
          >
            <RiMenu2Line className="w-4 h-4" />
          </button>

          <h2 className="text-base sm:text-lg font-bold text-neutral-900 tracking-tight truncate">
            {pageTitle}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            className="hidden lg:flex items-center justify-between w-64 xl:w-72 h-9 px-3 text-xs bg-slate-50 border border-slate-200/80 rounded-xl text-slate-400 hover:border-neutral-300 hover:bg-white transition-all cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <span>Cari menu atau fitur...</span>
            </span>
            <kbd className="px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 bg-white rounded-md border border-slate-200">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            className="flex lg:hidden items-center justify-center w-9 h-9 rounded-xl bg-white border border-slate-200/80 text-slate-600 hover:text-neutral-900 hover:bg-slate-50 transition-colors cursor-pointer"
            aria-label="Cari"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenNotif}
            className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-white border border-slate-200/80 text-slate-600 hover:text-neutral-900 hover:bg-slate-50 transition-colors cursor-pointer"
            aria-label="Notifikasi"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white" />
            )}
          </button>

          {/* Profile Dropdown */}
          <div
            ref={dropdownRef}
            className="relative pl-2 ml-1 border-l border-slate-200/80"
          >
            <button
              type="button"
              onClick={() => {
                if (logoutMutation.isPending) return;
                setIsDropdownOpen((prev) => !prev);
              }}
              className="flex items-center gap-2.5 p-1 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
              aria-expanded={isDropdownOpen}
              aria-haspopup="true"
            >
              <div className="relative flex items-center justify-center w-8 h-8 rounded-xl bg-[#222222] text-white font-bold text-xs shrink-0">
                {initials}
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-white" />
              </div>

              <div className="hidden md:flex flex-col text-left">
                <span className="text-xs font-bold text-neutral-900 leading-tight truncate max-w-[120px]">
                  {user?.name || "User"}
                </span>
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mt-0.5">
                  {displayRole.replace("_", " ")}
                </span>
              </div>

              <ChevronDown
                className={`hidden md:block w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                  isDropdownOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {isDropdownOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-lg border border-slate-200/80 py-1.5 z-50">
                <div className="px-3.5 py-2.5 border-b border-slate-100">
                  <p className="text-xs font-bold text-neutral-900 truncate">
                    {user?.name || "User"}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {user?.email || "-"}
                  </p>
                </div>

                <div className="p-1">
                  <button
                    type="button"
                    onClick={openProfileModal}
                    disabled={logoutMutation.isPending}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-neutral-900 rounded-xl transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
                  >
                    <UserCog className="w-4 h-4 text-slate-500" />
                    <span>Edit Profil</span>
                  </button>

                  <button
                    type="button"
                    onClick={openPasswordModal}
                    disabled={logoutMutation.isPending}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-neutral-900 rounded-xl transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
                  >
                    <KeyRound className="w-4 h-4 text-slate-500" />
                    <span>Ganti Password</span>
                  </button>
                </div>

                <div className="p-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={logoutMutation.isPending}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
                  >
                    {logoutMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <LogOut className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {logoutMutation.isPending ? "Keluar..." : "Log out"}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <BaseModal
        isOpen={activeModal === "profile"}
        onClose={() => setActiveModal(null)}
        title="Edit Profil"
      >
        <form onSubmit={handleUpdateProfile} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Lengkap
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-10 px-3 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-neutral-900"
              placeholder="Masukkan nama lengkap"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-10 px-3 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-neutral-900"
              placeholder="Masukkan alamat email"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="px-4 h-9 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={updateProfileMutation.isPending}
              className="flex items-center gap-1.5 px-4 h-9 text-xs font-semibold text-white bg-[#222222] hover:bg-neutral-800 rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
            >
              {updateProfileMutation.isPending && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              )}
              <span>Simpan Perubahan</span>
            </button>
          </div>
        </form>
      </BaseModal>

      {/* Modal Ganti Password */}
      <BaseModal
        isOpen={activeModal === "password"}
        onClose={() => setActiveModal(null)}
        title="Ganti Password"
      >
        <form onSubmit={handleChangePassword} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Password Lama
            </label>
            <div className="relative">
              <input
                type={showOldPass ? "text" : "password"}
                required
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className="w-full h-10 pl-3 pr-9 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-neutral-900"
                placeholder="Masukkan password saat ini"
              />
              <button
                type="button"
                onClick={() => setShowOldPass((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showOldPass ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Password Baru
            </label>
            <div className="relative">
              <input
                type={showNewPass ? "text" : "password"}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full h-10 pl-3 pr-9 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-neutral-900"
                placeholder="Minimal 8 karakter"
              />
              <button
                type="button"
                onClick={() => setShowNewPass((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showNewPass ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Konfirmasi Password Baru
            </label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full h-10 px-3 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-neutral-900"
              placeholder="Ulangi password baru"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="px-4 h-9 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={changePasswordMutation.isPending}
              className="flex items-center gap-1.5 px-4 h-9 text-xs font-semibold text-white bg-[#222222] hover:bg-neutral-800 rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
            >
              {changePasswordMutation.isPending && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              )}
              <span>Ubah Password</span>
            </button>
          </div>
        </form>
      </BaseModal>
    </>
  );
}
