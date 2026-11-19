"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, ArrowLeft } from "lucide-react";
import { useResetPassword } from "@/hooks/useAuth";
import { AuthSplitLayout } from "../components/AuthSplitLayout";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const [token] = useState(() => searchParams.get("token") || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  const { mutate: resetPassword, isPending } = useResetPassword();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");

    if (!token) {
      setPasswordError(
        "Token reset password tidak ditemukan atau tautan tidak valid.",
      );
      return;
    }

    if (newPassword.length < 6) {
      setPasswordError("Password minimal 6 karakter");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("Konfirmasi password tidak cocok");
      return;
    }

    resetPassword({ token, newPassword });
  };

  return (
    <AuthSplitLayout>
      <div className="mb-9 text-center">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Reset Password
        </h1>
        <p className="text-xs text-slate-400 mt-1.5">
          Buat password baru untuk akun Anda
        </p>
      </div>

      {!token ? (
        <div className="text-center space-y-5">
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-100 text-xs text-rose-600 leading-relaxed">
            Tautan reset password tidak valid atau token sudah kedaluwarsa.
            Silakan ajukan permintaan reset password ulang.
          </div>

          <Link
            href="/auth/sign-in"
            className="inline-flex items-center justify-center gap-2 w-full py-3 text-sm font-medium text-white bg-[#222222] hover:bg-black rounded-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Login</span>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="relative">
            <input
              type={showNewPassword ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Password Baru"
              required
              className="w-full py-2.5 pr-9 text-sm text-slate-900 placeholder-slate-400 bg-transparent border-b border-slate-200 focus:outline-none focus:border-neutral-900 transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowNewPassword((prev) => !prev)}
              className="absolute right-1 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
              aria-label={
                showNewPassword ? "Sembunyikan password" : "Tampilkan password"
              }
            >
              {showNewPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="relative">
            <input
              type={showConfirmPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Konfirmasi Password Baru"
              required
              className="w-full py-2.5 pr-9 text-sm text-slate-900 placeholder-slate-400 bg-transparent border-b border-slate-200 focus:outline-none focus:border-neutral-900 transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              className="absolute right-1 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
              aria-label={
                showConfirmPassword
                  ? "Sembunyikan konfirmasi password"
                  : "Tampilkan konfirmasi password"
              }
            >
              {showConfirmPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>

          {passwordError && (
            <p className="text-xs text-rose-600 font-medium">{passwordError}</p>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3 mt-2 text-sm font-medium text-white bg-[#222222] hover:bg-black rounded-sm transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isPending ? "Memproses..." : "Reset Password"}
          </button>

          <div className="pt-2 text-center">
            <Link
              href="/auth/sign-in"
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-neutral-900 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Login</span>
            </Link>
          </div>
        </form>
      )}
    </AuthSplitLayout>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-white text-sm text-slate-500">
          Memuat halaman...
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
