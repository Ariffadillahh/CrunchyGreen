"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  Sparkles,
  Send,
  Loader2,
  ArrowUpRight,
  ArrowDownLeft,
  Tag,
  Bot,
  User,
  Mic,
  Square,
} from "lucide-react";
import toast from "react-hot-toast";
import { useCategorizeTransaction } from "@/hooks/useAi";
import { useInfiniteProducts } from "@/hooks/useProducts";
import { usePosOptions } from "@/hooks/useTransactions";
import { CategorizeTransactionResult } from "@/types/aiTypes";
import AiTransactionActionCard from "./AiTransactionActionCard";

export interface CategorizeChatMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  sourcePrompt?: string;
  result?: CategorizeTransactionResult;
  isTransactionCreated?: boolean;
  timestamp: string;
}

interface CategorizeServiceViewProps {
  branchId: string;
  messages: CategorizeChatMessage[];
  setMessages: React.Dispatch<React.SetStateAction<CategorizeChatMessage[]>>;
  isExpanded: boolean;
}

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  0: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
  length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

let globalMessageSeq = 0;

function createMessageId(prefix: string): string {
  globalMessageSeq += 1;
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${globalMessageSeq}`;
}

function formatTime(date = new Date()) {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function CategorizeServiceView({
  branchId,
  messages,
  setMessages,
  isExpanded,
}: CategorizeServiceViewProps) {
  const [input, setInput] = useState("");
  const [isListening, setIsListening] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const baseInputRef = useRef("");
  const isSubmittingRef = useRef(false);

  // Query produk cabang aktif: /api/products?page=1&limit=100&status=ACTIVE&branchId=...
  const { data: productsData, isLoading: isLoadingProducts } =
    useInfiniteProducts({
      branchId: branchId || undefined,
      status: "ACTIVE",
      limit: 100,
    });

  const branchProductsList = useMemo(
    () => productsData?.pages.flatMap((page) => page.data) ?? [],
    [productsData],
  );

  // Ambil daftar diskon & pajak aktif
  const { data: posOptions } = usePosOptions();
  const discounts = posOptions?.discounts ?? [];
  const taxes = posOptions?.taxes ?? [];

  const samplePrompts = useMemo(() => {
    const availableProducts = branchProductsList
      .filter((product) => {
        const bp =
          product.branchProducts?.find((item) => item.branchId === branchId) ??
          product.branchProducts?.[0];
        return (bp?.stock ?? 0) > 0;
      })
      .slice(0, 3);

    const dynamicProductPrompts = availableProducts.map((product, index) => {
      const bp =
        product.branchProducts?.find((item) => item.branchId === branchId) ??
        product.branchProducts?.[0];
      const maxStock = bp?.stock ?? 1;
      const qty = index === 0 && maxStock >= 2 ? 2 : 1;
      return `${qty}x ${product.name}`;
    });

    return dynamicProductPrompts.length > 0
      ? dynamicProductPrompts
      : ["2x Paket Menu Utama + Minuman"];
  }, [branchProductsList, branchId]);

  const { mutate: categorize, isPending } = useCategorizeTransaction();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isPending]);

  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 100);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const toggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };

    const SpeechRecognitionAPI =
      win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      toast.error(
        "Browser kamu tidak mendukung fitur suara (gunakan Chrome/Edge).",
      );
      return;
    }

    const recognition = new SpeechRecognitionAPI();
    recognition.lang = "id-ID";
    recognition.continuous = false;
    recognition.interimResults = true;

    baseInputRef.current = input.trim();

    recognition.onstart = () => setIsListening(true);

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }

      const combined = baseInputRef.current
        ? `${baseInputRef.current} ${transcript.trim()}`
        : transcript.trim();

      setInput(combined);
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      setIsListening(false);
      if (event.error === "not-allowed") {
        toast.error("Izin mikrofon ditolak oleh browser.");
      } else if (event.error !== "aborted" && event.error !== "no-speech") {
        toast.error("Gagal menangkap suara, silakan coba lagi.");
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      inputRef.current?.focus();
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const sendPrompt = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isPending || isSubmittingRef.current) return;

    if (!branchId) {
      toast.error("Pilih cabang aktif terlebih dahulu.");
      return;
    }

    isSubmittingRef.current = true;

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    const userMsg: CategorizeChatMessage = {
      id: createMessageId("user"),
      sender: "user",
      text: trimmed,
      timestamp: formatTime(),
    };

    setMessages((prev) => {
      if (prev.some((m) => m.id === userMsg.id)) return prev;
      return [...prev, userMsg];
    });
    setInput("");

    categorize(
      { branchId, text: trimmed },
      {
        onSuccess: (res) => {
          const aiMsg: CategorizeChatMessage = {
            id: createMessageId("ai"),
            sender: "ai",
            text:
              res.type === "INCOME"
                ? `Terdeteksi sebagai Pemasukan (${res.category}). Silakan periksa rincian, stok, serta pajak/diskon sebelum membuat transaksi.`
                : `Terdeteksi sebagai Pengeluaran (${res.category}) sebesar ${formatRupiah(res.totalAmount)}.`,
            sourcePrompt: trimmed,
            result: res,
            isTransactionCreated: false,
            timestamp: formatTime(),
          };
          setMessages((prev) => {
            if (prev.some((m) => m.id === aiMsg.id)) return prev;
            return [...prev, aiMsg];
          });
        },
        onError: (err: unknown) => {
          const errMessage =
            err instanceof Error
              ? err.message
              : "Maaf, AI Service sedang tidak dapat memproses catatan tersebut.";
          const errMsg: CategorizeChatMessage = {
            id: createMessageId("err"),
            sender: "ai",
            text: errMessage,
            timestamp: formatTime(),
          };
          setMessages((prev) => {
            if (prev.some((m) => m.id === errMsg.id)) return prev;
            return [...prev, errMsg];
          });
        },
        onSettled: () => {
          isSubmittingRef.current = false;
        },
      },
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) {
      toast.error("Tulis atau ucapkan catatan transaksi terlebih dahulu");
      return;
    }
    sendPrompt(input);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Area Chat */}
      <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4 bg-slate-50/70">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto py-4 space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-[#222222] text-white flex items-center justify-center shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>

            <div className="space-y-1">
              <h3 className="text-sm font-bold text-neutral-900">
                Kategorisasi &amp; Buat Transaksi Instan
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Ketik atau tekan ikon mikrofon untuk menyebutkan pesanan kasir.
                AI akan mencocokkan produk cabang dan menyiapkan transaksi.
              </p>
            </div>

            <div className="w-full space-y-1.5 pt-1">
              <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                Contoh Cepat
              </p>
              {isLoadingProducts ? (
                <div className="flex flex-wrap justify-center gap-1.5 animate-pulse">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-7 w-32 rounded-lg bg-slate-200/70"
                    />
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap justify-center gap-1.5">
                  {samplePrompts.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => sendPrompt(sample)}
                      className="px-2.5 py-1.5 text-[11px] font-medium text-neutral-800 bg-white hover:bg-[#222222] hover:text-white border border-slate-200/90 rounded-lg transition-colors cursor-pointer"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div
            className={`mx-auto space-y-3.5 ${
              isExpanded ? "max-w-3xl" : "w-full"
            }`}
          >
            {messages.map((msg) =>
              msg.sender === "user" ? (
                <div key={msg.id} className="flex items-end justify-end gap-2">
                  <div className="max-w-[82%] space-y-1 text-right">
                    <div className="inline-block text-left px-3.5 py-2 rounded-2xl rounded-br-sm bg-[#222222] text-white text-xs leading-relaxed">
                      {msg.text}
                    </div>
                    <p className="text-[10px] text-slate-400 pr-1">
                      {msg.timestamp}
                    </p>
                  </div>
                  <div className="w-6 h-6 rounded-lg bg-neutral-200 text-neutral-700 flex items-center justify-center shrink-0 mb-4">
                    <User className="w-3 h-3" />
                  </div>
                </div>
              ) : (
                <div key={msg.id} className="flex items-start gap-2">
                  <div className="w-6 h-6 rounded-lg bg-[#222222] text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-3.5 h-3.5" />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="bg-white border border-slate-200/90 rounded-2xl rounded-tl-sm p-3.5 space-y-3">
                      <p className="text-xs text-neutral-800 leading-relaxed">
                        {msg.text}
                      </p>

                      {msg.result && (
                        <>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-2.5 space-y-1.5">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                Tipe Transaksi
                              </span>
                              <div>
                                {msg.result.type === "INCOME" ? (
                                  <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                                    <ArrowUpRight className="h-3 w-3" />
                                    Pemasukan
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                                    <ArrowDownLeft className="h-3 w-3" />
                                    Pengeluaran
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-2.5 space-y-1.5">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                Kategori
                              </span>
                              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                                <Tag className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <span className="truncate">
                                  {msg.result.category}
                                </span>
                              </div>
                            </div>
                          </div>

                          <AiTransactionActionCard
                            branchId={branchId}
                            sourcePrompt={msg.sourcePrompt ?? msg.text}
                            result={msg.result}
                            products={branchProductsList}
                            discounts={discounts}
                            taxes={taxes}
                            isCreated={Boolean(msg.isTransactionCreated)}
                            onSuccessCreate={() =>
                              setMessages((prev) =>
                                prev.map((m) =>
                                  m.id === msg.id
                                    ? { ...m, isTransactionCreated: true }
                                    : m,
                                ),
                              )
                            }
                          />
                        </>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-400 pl-1">
                      {msg.timestamp}
                    </p>
                  </div>
                </div>
              ),
            )}

            {isPending && (
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-[#222222] text-white flex items-center justify-center shrink-0">
                  <Bot className="w-3.5 h-3.5" />
                </div>
                <div className="px-3.5 py-2.5 rounded-2xl rounded-tl-sm bg-white border border-slate-200/90 inline-flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-neutral-900" />
                  <span>Menganalisis transaksi...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Quick Chips Bar */}
      {messages.length > 0 && (
        <div className="px-3.5 py-2 bg-white border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto custom-scrollbar shrink-0">
          <span className="text-[10px] font-semibold text-slate-400 shrink-0">
            Coba:
          </span>
          {samplePrompts.map((sample) => (
            <button
              key={sample}
              type="button"
              disabled={isPending}
              onClick={() => sendPrompt(sample)}
              className="px-2 py-1 text-[10px] font-medium text-slate-600 bg-slate-50 hover:bg-neutral-100 hover:text-neutral-900 border border-slate-200/80 rounded-md whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50"
            >
              {sample}
            </button>
          ))}
        </div>
      )}

      {/* Input Box + Voice-to-Text */}
      <form
        onSubmit={handleSubmit}
        className="p-3 bg-white border-t border-slate-200/80 shrink-0"
      >
        <div
          className={`mx-auto flex items-center gap-2 ${
            isExpanded ? "max-w-3xl" : "w-full"
          }`}
        >
          <div className="relative flex-1">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isPending}
              placeholder={
                isListening
                  ? "Mendengarkan suara Anda..."
                  : "Ketik atau ucapkan catatan transaksi..."
              }
              className={`w-full h-10 pl-3.5 pr-10 text-xs bg-slate-50 border rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white transition-colors ${
                isListening
                  ? "border-rose-500 ring-2 ring-rose-500/15 bg-rose-50/30"
                  : "border-slate-200 focus:border-neutral-900"
              }`}
            />

            <button
              type="button"
              onClick={toggleVoiceInput}
              disabled={isPending}
              title={
                isListening ? "Hentikan rekaman suara" : "Input suara (id-ID)"
              }
              aria-label={
                isListening ? "Hentikan rekaman suara" : "Input suara"
              }
              className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 ${
                isListening
                  ? "bg-rose-600 text-white animate-pulse"
                  : "text-slate-500 hover:text-neutral-900 hover:bg-slate-200/70"
              }`}
            >
              {isListening ? (
                <Square className="w-3 h-3 fill-current" />
              ) : (
                <Mic className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <button
            type="submit"
            disabled={isPending || !input.trim()}
            className="h-10 px-3.5 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-[#222222] hover:bg-black rounded-xl transition-colors disabled:opacity-40 cursor-pointer shrink-0"
          >
            {isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                {isExpanded && <span>Kirim</span>}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
