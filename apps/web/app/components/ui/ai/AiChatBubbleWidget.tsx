"use client";

import React, { useState, useEffect } from "react";
import {
  Sparkles,
  RotateCcw,
  X,
  Maximize2,
  Minimize2,
  Layers,
  FileSpreadsheet,
  BarChart3,
  MessageSquareText,
} from "lucide-react";
import CategorizeServiceView, {
  CategorizeChatMessage,
} from "./services/CategorizeServiceView";
import BatchCategorizeServiceView from "./services/BatchCategorizeServiceView";
import ImportCsvServiceView from "./services/ImportCsvServiceView";
import FinancialSummaryServiceView from "./services/FinancialSummaryServiceView";

export type AiServiceMode =
  | "CATEGORIZE"
  | "CATEGORIZE_BATCH"
  | "IMPORT_CSV"
  | "FINANCIAL_SUMMARY";

const AI_SERVICES: {
  id: AiServiceMode;
  shortLabel: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  ready: boolean;
}[] = [
  {
    id: "CATEGORIZE",
    shortLabel: "Kategorisasi",
    subtitle: "Deteksi tipe & kategori transaksi otomatis",
    icon: MessageSquareText,
    ready: true,
  },
  {
    id: "CATEGORIZE_BATCH",
    shortLabel: "Batch",
    subtitle: "Kategorisasi hingga 200 catatan sekaligus",
    icon: Layers,
    ready: false,
  },
  {
    id: "IMPORT_CSV",
    shortLabel: "Impor CSV",
    subtitle: "Normalisasi laporan POS .csv / .xlsx",
    icon: FileSpreadsheet,
    ready: false,
  },
  {
    id: "FINANCIAL_SUMMARY",
    shortLabel: "Ringkasan",
    subtitle: "Analisis performa & rekomendasi bisnis",
    icon: BarChart3,
    ready: false,
  },
];

export default function AiChatBubbleWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeService, setActiveService] =
    useState<AiServiceMode>("CATEGORIZE");

  const [categorizeMessages, setCategorizeMessages] = useState<
    CategorizeChatMessage[]
  >([]);

  const activeConfig =
    AI_SERVICES.find((s) => s.id === activeService) ?? AI_SERVICES[0];

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const handleClearActive = () => {
    if (activeService === "CATEGORIZE") {
      setCategorizeMessages([]);
    }
  };

  const hasClearableData =
    activeService === "CATEGORIZE" && categorizeMessages.length > 0;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setIsOpen(true);
          setIsExpanded(false);
        }}
        aria-label="Buka CrunchyGreen AI Assistant"
        className={`fixed bottom-6 right-6 z-40 flex items-center gap-2.5 px-4 py-3.5 rounded-full bg-[#222222] hover:bg-black text-white shadow-xl shadow-black/20 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer ${
          isOpen
            ? "scale-0 opacity-0 pointer-events-none"
            : "scale-100 opacity-100"
        }`}
      >
        <div className="relative flex items-center justify-center">
          <Sparkles className="w-4 h-4 text-white" />
          <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400" />
        </div>
        <span className="text-xs font-bold tracking-wide">AI Assistant</span>
      </button>

      {/* Backdrop hanya muncul saat mode diperbesar (Expanded) */}
      {isOpen && isExpanded && (
        <div
          onClick={() => setIsExpanded(false)}
          className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[1px] transition-opacity"
        />
      )}

      {/* Chat Window (Default Compact, Bisa Diperbesar) */}
      {isOpen && (
        <div
          className={`fixed z-50 bg-white border border-slate-200/90 shadow-2xl flex flex-col overflow-hidden transition-all duration-200 ${
            isExpanded
              ? "inset-3 sm:inset-6 md:inset-10 lg:inset-x-28 lg:inset-y-10 rounded-3xl"
              : "bottom-6 right-6 w-[calc(100vw-2rem)] sm:w-[420px] h-[580px] max-h-[82vh] rounded-2xl"
          }`}
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-[#222222] text-white flex items-center justify-between gap-2.5 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-xs sm:text-sm font-bold truncate">
                    CrunchyGreen AI
                  </h2>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    Online
                  </span>
                </div>
                <p className="text-[11px] text-neutral-400 truncate">
                  {activeConfig.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {hasClearableData && (
                <button
                  type="button"
                  onClick={handleClearActive}
                  title="Bersihkan percakapan"
                  className="p-1.5 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsExpanded((prev) => !prev)}
                title={isExpanded ? "Perkecil jendela" : "Perbesar layar"}
                className="hidden sm:flex p-1.5 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                {isExpanded ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Tutup (Esc)"
                className="p-1.5 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Service Switcher Tabs */}
          <div className="px-3 py-2 bg-neutral-900 flex items-center gap-1.5 overflow-x-auto custom-scrollbar shrink-0">
            {AI_SERVICES.map((service) => {
              const Icon = service.icon;
              const isSelected = activeService === service.id;

              return (
                <button
                  key={service.id}
                  type="button"
                  onClick={() => setActiveService(service.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-white text-neutral-900"
                      : "bg-white/5 text-neutral-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span>{service.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Active Service Content */}
          {activeService === "CATEGORIZE" && (
            <CategorizeServiceView
              messages={categorizeMessages}
              setMessages={setCategorizeMessages}
              isExpanded={isExpanded}
            />
          )}

          {activeService === "CATEGORIZE_BATCH" && (
            <BatchCategorizeServiceView
              onBackToCategorize={() => setActiveService("CATEGORIZE")}
            />
          )}

          {activeService === "IMPORT_CSV" && (
            <ImportCsvServiceView
              onBackToCategorize={() => setActiveService("CATEGORIZE")}
            />
          )}

          {activeService === "FINANCIAL_SUMMARY" && (
            <FinancialSummaryServiceView
              onBackToCategorize={() => setActiveService("CATEGORIZE")}
            />
          )}
        </div>
      )}
    </>
  );
}
