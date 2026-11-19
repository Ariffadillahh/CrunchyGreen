"use client";

import { BaseModal } from "@/app/components/ui/BaseModal";
import { useForgotPassword } from "@/hooks/useAuth";
import React, { useState } from "react";

interface ForgotPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ForgotPasswordModal: React.FC<ForgotPasswordModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [email, setEmail] = useState("");
  const { mutate: forgotPassword, isPending } = useForgotPassword();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    forgotPassword(
      { email },
      {
        onSuccess: () => {
          setEmail("");
          onClose();
        },
      },
    );
  };

  return (
    <BaseModal isOpen={isOpen} onClose={onClose} title="Forgot Password">
      <form onSubmit={handleSubmit} className="space-y-5">
        <p className="text-xs text-slate-500 leading-relaxed">
          Masukkan email terdaftar Anda untuk menerima instruksi dan token reset
          password.
        </p>

        <div>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Address"
            required
            className="w-full py-2.5 text-sm text-slate-900 placeholder-slate-400 bg-transparent border-b border-slate-200 focus:outline-none focus:border-neutral-900 transition-colors"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-sm hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="px-5 py-2.5 text-xs font-medium text-white bg-[#222222] hover:bg-black rounded-sm transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isPending ? "Mengirim..." : "Kirim Token"}
          </button>
        </div>
      </form>
    </BaseModal>
  );
};
