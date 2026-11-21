"use client";

import { useLogin } from "@/hooks/useAuth";
import React, { useState, useEffect } from "react";
import { Eye, EyeOff } from "lucide-react";
import { ForgotPasswordModal } from "../components/ForgotPasswordModal";
import { AuthSplitLayout } from "../components/AuthSplitLayout";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);

  const { mutate: login, isPending } = useLogin();

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setEmail("");
        setPassword("");
        setShowPassword(false);
        setRememberMe(false);
      }
    };

    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    login(
      { email, password, rememberMe },
      {
        onSuccess: (res) => {
          const responseData = res?.data || res;
          if (responseData?.accessToken && responseData?.user) {
            setEmail("");
            setPassword("");
            setShowPassword(false);
            setRememberMe(false);
          }
        },
      },
    );
  };

  return (
    <AuthSplitLayout>
      <div className="mb-9 text-center">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Login
        </h1>
        <p className="text-xs text-slate-400 mt-1.5">
          Masuk ke akun Anda untuk melanjutkan
        </p>
      </div>

      <form onSubmit={handleLogin} autoComplete="off" className="space-y-6">
        <div>
          <input
            type="email"
            name="login-email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Address"
            required
            className="w-full py-2.5 text-sm text-slate-900 placeholder-slate-400 bg-transparent border-b border-slate-200 focus:outline-none focus:border-neutral-900 transition-colors"
          />
        </div>

        <div className="relative">
          <input
            type={showPassword ? "text" : "password"}
            name="login-password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            required
            className="w-full py-2.5 pr-9 text-sm text-slate-900 placeholder-slate-400 bg-transparent border-b border-slate-200 focus:outline-none focus:border-neutral-900 transition-colors"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-1 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
            aria-label={
              showPassword ? "Sembunyikan password" : "Tampilkan password"
            }
          >
            {showPassword ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between text-xs pt-1">
          <label className="flex items-center gap-2 cursor-pointer text-slate-500 hover:text-slate-800">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-3.5 h-3.5 rounded-xs border-slate-300 text-neutral-900 focus:ring-neutral-900/20 cursor-pointer"
            />
            <span>Remember Me</span>
          </label>

          <button
            type="button"
            onClick={() => setIsForgotModalOpen(true)}
            className="text-slate-500 hover:text-neutral-900 underline underline-offset-4 transition-colors cursor-pointer"
          >
            Forgot Password
          </button>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full py-3 mt-2 text-sm font-medium text-white bg-[#222222] hover:bg-black rounded-sm transition-colors disabled:opacity-50 cursor-pointer"
        >
          {isPending ? "Logging in..." : "Login"}
        </button>
      </form>

      <ForgotPasswordModal
        isOpen={isForgotModalOpen}
        onClose={() => setIsForgotModalOpen(false)}
      />
    </AuthSplitLayout>
  );
}
