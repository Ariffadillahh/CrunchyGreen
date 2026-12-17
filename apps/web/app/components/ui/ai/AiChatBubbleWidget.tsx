"use client";

import React, {
  useState,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import {
  Sparkles,
  RotateCcw,
  X,
  Maximize2,
  Minimize2,
  FileSpreadsheet,
  BarChart3,
  MessageSquareText,
  Store,
  ChevronLeft,
} from "lucide-react";
import { useBranches } from "@/hooks/useBranches";
import { UserState } from "@/types/navigationTypes";
import { readBranchId, readUser } from "@/lib/authStorage";
import CategorizeServiceView, {
  CategorizeChatMessage,
} from "./services/CategorizeServiceView";
import ImportCsvServiceView from "./services/ImportCsvServiceView";
import FinancialSummaryServiceView from "./services/FinancialSummaryServiceView";

export type AiServiceMode = "CATEGORIZE" | "IMPORT_CSV" | "FINANCIAL_SUMMARY";

const AI_SERVICES: {
  id: AiServiceMode;
  shortLabel: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  ready: boolean;
  adminOnly?: boolean;
}[] = [
  {
    id: "CATEGORIZE",
    shortLabel: "Kategorisasi",
    subtitle: "Deteksi tipe & kategori transaksi otomatis",
    icon: MessageSquareText,
    ready: true,
  },
  {
    id: "IMPORT_CSV",
    shortLabel: "Impor CSV",
    subtitle: "Normalisasi laporan POS .csv / .xlsx",
    icon: FileSpreadsheet,
    ready: true,
  },
  {
    id: "FINANCIAL_SUMMARY",
    shortLabel: "Ringkasan",
    subtitle: "Analisis performa & rekomendasi bisnis",
    icon: BarChart3,
    ready: true,
    adminOnly: true,
  },
];

const CHAT_STORAGE_PREFIX = "cg_ai_categorize_history_v1";

const emptySubscribe = () => () => {};
let cachedUserKey: string | null = null;
let cachedUserSnapshot: UserState | null = null;

function getStoredUserSnapshot(): UserState | null {
  if (typeof window === "undefined") return null;
  const user = readUser<UserState>();
  const key = user ? JSON.stringify(user) : null;
  if (key === cachedUserKey) return cachedUserSnapshot;
  cachedUserKey = key;
  cachedUserSnapshot = user;
  return cachedUserSnapshot;
}

function loadChatHistory(storageKey: string): CategorizeChatMessage[] {
  if (typeof window === "undefined" || !storageKey) return [];
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function AiChatBubbleWidget() {
  const currentUser = useSyncExternalStore(
    emptySubscribe,
    getStoredUserSnapshot,
    () => null,
  );
  const storedBranchId = useSyncExternalStore(
    emptySubscribe,
    () => readBranchId() ?? "",
    () => "",
  );
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeService, setActiveService] =
    useState<AiServiceMode>("CATEGORIZE");
  const [selectedBranchId, setSelectedBranchId] = useState("");

  const orgRole =
    currentUser?.organizationMemberships?.[0]?.role ||
    currentUser?.organizations?.[0]?.role;
  const isOrgAdmin = orgRole === "OWNER" || orgRole === "ADMIN";

  const availableServices = useMemo(
    () => AI_SERVICES.filter((service) => !service.adminOnly || isOrgAdmin),
    [isOrgAdmin],
  );

  const resolvedActiveService: AiServiceMode =
    activeService === "FINANCIAL_SUMMARY" && !isOrgAdmin
      ? "CATEGORIZE"
      : activeService;

  const userBranchMembership =
    currentUser?.branchMemberships?.[0] || currentUser?.branches?.[0];
  const managerBranchId = storedBranchId || userBranchMembership?.branch?.id;
  const managerBranchName = userBranchMembership?.branch?.name || "Cabang Anda";

  const { data: branches = [], isLoading: isLoadingBranches } =
    useBranches(false);

  const resolvedAdminBranchId = useMemo(() => {
    if (branches.length === 0) return "";
    const exists = branches.some((b) => b.id === selectedBranchId);
    return exists ? selectedBranchId : branches[0].id;
  }, [branches, selectedBranchId]);

  const effectiveBranchId = isOrgAdmin
    ? resolvedAdminBranchId
    : managerBranchId || resolvedAdminBranchId;

  const historyStorageKey = useMemo(() => {
    const uid = currentUser?.id || "guest";
    const bid = effectiveBranchId || "default";
    return `${CHAT_STORAGE_PREFIX}:${uid}:${bid}`;
  }, [currentUser?.id, effectiveBranchId]);

  const [messagesByKey, setMessagesByKey] = useState<
    Record<string, CategorizeChatMessage[]>
  >({});

  const categorizeMessages = useMemo(() => {
    if (messagesByKey[historyStorageKey]) {
      return messagesByKey[historyStorageKey];
    }
    if (!isHydrated) return [];
    return loadChatHistory(historyStorageKey);
  }, [messagesByKey, historyStorageKey, isHydrated]);

  const setCategorizeMessages: React.Dispatch<
    React.SetStateAction<CategorizeChatMessage[]>
  > = (updater) => {
    setMessagesByKey((prev) => {
      const current =
        prev[historyStorageKey] ?? loadChatHistory(historyStorageKey);
      const next = typeof updater === "function" ? updater(current) : updater;

      try {
        if (next.length === 0) {
          sessionStorage.removeItem(historyStorageKey);
        } else {
          sessionStorage.setItem(historyStorageKey, JSON.stringify(next));
        }
      } catch {}

      return {
        ...prev,
        [historyStorageKey]: next,
      };
    });
  };

  const activeConfig =
    availableServices.find((s) => s.id === resolvedActiveService) ??
    availableServices[0];

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const handleClearActive = () => {
    if (resolvedActiveService === "CATEGORIZE") {
      setCategorizeMessages([]);
    }
  };

  const hasClearableData =
    resolvedActiveService === "CATEGORIZE" && categorizeMessages.length > 0;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setIsOpen(true);
          setIsExpanded(false);
        }}
        title="Buka CrunchyGreen AI Assistant"
        aria-label="Buka CrunchyGreen AI Assistant"
        className={`group fixed right-0 bottom-12 md:bottom-5 -translate-y-1/2 z-40 flex items-center gap-1.5 pl-2.5 pr-2 py-3 rounded-l-2xl bg-[#222222]/90 hover:bg-[#222222] text-white border border-r-0 border-white/10 shadow-lg transition-all duration-200 hover:pr-3 cursor-pointer ${
          isOpen
            ? "pointer-events-none translate-x-full opacity-0"
            : "translate-x-0 opacity-100"
        }`}
      >
        <ChevronLeft className="w-3 h-3 text-neutral-400 group-hover:text-white transition-transform duration-200 group-hover:-translate-x-0.5" />
        <div className="relative flex items-center justify-center">
          <Sparkles className="w-4 h-4 text-white" />
          <span className="absolute -top-1 -right-1 w-1.5 h-1.5 rounded-full bg-emerald-400" />
        </div>
        <span className="max-w-0 overflow-hidden whitespace-nowrap text-[11px] font-bold tracking-wide opacity-0 transition-all duration-200 group-hover:max-w-[32px] group-hover:opacity-100 group-hover:ml-0.5">
          AI
        </span>
      </button>

      <div
        onClick={() => setIsExpanded(false)}
        className={`fixed inset-0 z-50 bg-black/45 transition-opacity duration-200 ${
          isOpen && isExpanded
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      />

      <div
        style={{ contain: "layout paint" }}
        className={`fixed bg-white border border-slate-200 flex flex-col overflow-hidden origin-bottom-right transition-all duration-200 ease-out ${
          isExpanded
            ? "z-60 inset-3 sm:inset-6 md:inset-10 lg:inset-x-28 lg:inset-y-10 rounded-3xl shadow-xl"
            : "z-40 bottom-5 right-5 w-[calc(100vw-2rem)] sm:w-[420px] h-[580px] max-h-[82vh] rounded-2xl shadow-xl"
        } ${
          isOpen
            ? "opacity-100 translate-y-0 scale-100 pointer-events-auto"
            : "opacity-0 translate-y-4 scale-95 pointer-events-none"
        }`}
      >
        <div className="px-4 py-3.5 bg-[#222222] text-white flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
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

        <div className="px-3 py-2 bg-neutral-900 flex items-center gap-1.5 overflow-x-auto custom-scrollbar shrink-0">
          {availableServices.map((service) => {
            const Icon = service.icon;
            const isSelected = resolvedActiveService === service.id;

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

        {resolvedActiveService !== "FINANCIAL_SUMMARY" && (
          <div className="px-3.5 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2 text-[11px] shrink-0">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 shrink-0">
              <Store className="w-3.5 h-3.5 text-slate-500" />
              Cabang:
            </span>

            {!isHydrated || (isLoadingBranches && isOrgAdmin) ? (
              <div className="h-5 w-32 rounded bg-slate-200 animate-pulse" />
            ) : isOrgAdmin ? (
              <select
                value={resolvedAdminBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                disabled={branches.length === 0}
                aria-label="Pilih cabang transaksi"
                className="flex-1 max-w-[240px] h-7 px-2 text-[11px] font-semibold text-neutral-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-neutral-900 cursor-pointer truncate disabled:cursor-not-allowed"
              >
                {branches.length === 0 ? (
                  <option value="">Belum ada cabang</option>
                ) : (
                  branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))
                )}
              </select>
            ) : (
              <span className="font-semibold text-neutral-900 truncate">
                {managerBranchName}
              </span>
            )}
          </div>
        )}

        <div
          className={
            resolvedActiveService === "CATEGORIZE"
              ? "flex flex-1 min-h-0 flex-col"
              : "hidden"
          }
        >
          <CategorizeServiceView
            branchId={effectiveBranchId}
            messages={categorizeMessages}
            setMessages={setCategorizeMessages}
            isExpanded={isExpanded}
          />
        </div>

        <div
          className={
            resolvedActiveService === "IMPORT_CSV"
              ? "flex flex-1 min-h-0 flex-col"
              : "hidden"
          }
        >
          <ImportCsvServiceView
            branchId={effectiveBranchId}
            isExpanded={isExpanded}
            onBackToCategorize={() => setActiveService("CATEGORIZE")}
          />
        </div>

        {isOrgAdmin && (
          <div
            className={
              resolvedActiveService === "FINANCIAL_SUMMARY"
                ? "flex flex-1 min-h-0 flex-col"
                : "hidden"
            }
          >
            <FinancialSummaryServiceView
              isExpanded={isExpanded}
              onBackToCategorize={() => setActiveService("CATEGORIZE")}
            />
          </div>
        )}
      </div>
    </>
  );
}
