"use client";

import React from "react";

interface CurrencyInputProps {
  value: string;
  onChange: (rawDigits: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  size?: "sm" | "md";
  className?: string;
}

function formatRupiahDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export default function CurrencyInput({
  value,
  onChange,
  placeholder = "25.000",
  required = false,
  disabled = false,
  size = "md",
  className = "",
}: CurrencyInputProps) {
  const formattedValue = formatRupiahDigits(value);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value
      .replace(/\D/g, "")
      .replace(/^0+(?=\d)/, "");
    onChange(digitsOnly);
  };

  const sizeClasses =
    size === "sm"
      ? "h-9 pl-9 pr-3 py-2 text-xs rounded-lg bg-white"
      : "pl-10 pr-4 py-2.5 text-sm rounded-xl bg-slate-50 focus:bg-white";

  return (
    <div className={`relative flex items-center ${className}`}>
      <span
        className={`absolute top-1/2 -translate-y-1/2 font-bold text-slate-400 pointer-events-none select-none leading-none ${
          size === "sm" ? "left-3 text-[11px]" : "left-3.5 text-xs"
        }`}
      >
        Rp
      </span>
      <input
        type="text"
        inputMode="numeric"
        value={formattedValue}
        onChange={handleChange}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        className={`w-full border border-slate-200 text-neutral-900 placeholder-slate-400 focus:outline-none focus:border-neutral-900 transition-colors disabled:opacity-50 ${sizeClasses}`}
      />
    </div>
  );
}
