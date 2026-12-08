"use client";

import React from "react";
import { FileSpreadsheet } from "lucide-react";

interface ImportCsvServiceViewProps {
  onBackToCategorize: () => void;
}

export default function ImportCsvServiceView({
  onBackToCategorize,
}: ImportCsvServiceViewProps) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center p-6 bg-slate-50/70 space-y-3">
      <div className="w-11 h-11 rounded-2xl bg-[#222222] text-white flex items-center justify-center">
        <FileSpreadsheet className="w-5 h-5" />
      </div>
      <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">
        Segera Hadir
      </span>
      <h3 className="text-sm font-bold text-neutral-900">
        Impor &amp; Normalisasi CSV / XLSX
      </h3>
      <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
        Unggah laporan penjualan marketplace atau POS (.csv / .xlsx) untuk
        pemetaan kolom dan pencocokan produk otomatis.
      </p>
      <button
        type="button"
        onClick={onBackToCategorize}
        className="mt-1 px-4 py-2 text-xs font-semibold text-white bg-[#222222] hover:bg-black rounded-xl transition-colors cursor-pointer"
      >
        Gunakan Kategorisasi Satuan
      </button>
    </div>
  );
}
