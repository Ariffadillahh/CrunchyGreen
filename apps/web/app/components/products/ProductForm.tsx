"use client";

import React, { useState, useCallback } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Save,
  Upload,
  Barcode,
  Package,
  Copy,
  Plus,
  Trash2,
  Loader2,
} from "lucide-react";
import CategorySelectWithManage from "./CategorySelectWithManage";
import {
  ProductItem,
  ProductStatus,
  UpsertProductFormPayload,
} from "@/types/productTypes";

interface ProductFormProps {
  mode: "create" | "edit";
  initialProduct?: ProductItem;
  backHref: string;
  isSubmitting: boolean;
  onSubmit: (
    payload: UpsertProductFormPayload,
    resetForm: () => void,
  ) => void | Promise<unknown>;
  onSubmitBatch?: (
    payloads: UpsertProductFormPayload[],
    resetForm: () => void,
  ) => void | Promise<unknown>;
}

interface DraftProductRow {
  localId: string;
  name: string;
  categoryId: string;
  description: string;
  status: ProductStatus;
  imageFile: File | null;
  imagePreview: string | null;
}

let draftSequence = 0;

function createEmptyDraft(defaultCategoryId = ""): DraftProductRow {
  draftSequence += 1;
  return {
    localId: `draft-${draftSequence}`,
    name: "",
    categoryId: defaultCategoryId,
    description: "",
    status: "ACTIVE",
    imageFile: null,
    imagePreview: null,
  };
}

export default function ProductForm({
  mode,
  initialProduct,
  backHref,
  isSubmitting,
  onSubmit,
  onSubmitBatch,
}: ProductFormProps) {
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);

  const [drafts, setDrafts] = useState<DraftProductRow[]>(() => [
    mode === "edit" && initialProduct
      ? {
          localId: initialProduct.id,
          name: initialProduct.name || "",
          categoryId: initialProduct.categoryId || "",
          description: initialProduct.description || "",
          status: initialProduct.status || "ACTIVE",
          imageFile: null,
          imagePreview: initialProduct.image || null,
        }
      : {
          localId: "draft-initial",
          name: "",
          categoryId: "",
          description: "",
          status: "ACTIVE",
          imageFile: null,
          imagePreview: null,
        },
  ]);

  const busy = isSubmitting || isBatchProcessing;

  const resetAllDrafts = useCallback(() => {
    setDrafts([createEmptyDraft()]);
  }, []);

  const handleAddDraftRow = () => {
    if (busy) return;
    const lastCategory = drafts[drafts.length - 1]?.categoryId || "";
    setDrafts((prev) => [...prev, createEmptyDraft(lastCategory)]);
  };

  const handleRemoveDraftRow = (localId: string) => {
    if (busy) return;
    setDrafts((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((item) => item.localId !== localId);
    });
  };

  const updateDraftField = <K extends keyof DraftProductRow>(
    localId: string,
    key: K,
    value: DraftProductRow[K],
  ) => {
    if (busy) return;
    setDrafts((prev) =>
      prev.map((item) =>
        item.localId === localId ? { ...item, [key]: value } : item,
      ),
    );
  };

  const handleDraftImageChange = (
    localId: string,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    if (busy) return;
    const file = e.target.files?.[0];
    if (!file) return;
    setDrafts((prev) =>
      prev.map((item) =>
        item.localId === localId
          ? {
              ...item,
              imageFile: file,
              imagePreview: URL.createObjectURL(file),
            }
          : item,
      ),
    );
  };

  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} berhasil disalin`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;

    const payloads: UpsertProductFormPayload[] = drafts.map((d) => ({
      name: d.name.trim(),
      sku: mode === "edit" ? initialProduct?.sku || "" : "",
      barcode: mode === "edit" ? initialProduct?.barcode || "" : "",
      categoryId: d.categoryId,
      description: d.description.trim(),
      status: d.status,
      imageFile: d.imageFile,
    }));

    if (payloads.some((p) => !p.name)) {
      toast.error("Semua baris produk wajib memiliki nama.");
      return;
    }

    setIsBatchProcessing(true);
    try {
      if (mode === "edit" || payloads.length === 1) {
        await onSubmit(payloads[0], resetAllDrafts);
        return;
      }

      if (onSubmitBatch) {
        await onSubmitBatch(payloads, resetAllDrafts);
        return;
      }

      for (let i = 0; i < payloads.length; i++) {
        await Promise.resolve(onSubmit(payloads[i], () => {}));
      }
      resetAllDrafts();
      toast.success(`${payloads.length} produk berhasil ditambahkan`);
    } finally {
      setIsBatchProcessing(false);
    }
  };

  return (
    <div className="space-y-5 pb-20 md:pb-10">
      <div className="flex items-center gap-3">
        <Link
          href={backHref}
          aria-disabled={busy}
          tabIndex={busy ? -1 : undefined}
          className={`flex items-center justify-center w-9 h-9 rounded-xl bg-white border border-slate-200/80 text-slate-600 hover:text-neutral-900 hover:bg-slate-50 transition-colors shrink-0 ${
            busy ? "opacity-50 pointer-events-none cursor-not-allowed" : ""
          }`}
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-lg font-bold text-neutral-900">
            {mode === "create" ? "Tambah Produk Baru" : "Edit Produk"}
          </h1>
          <p className="text-xs text-slate-500">
            {mode === "create"
              ? "Lengkapi informasi produk. Klik tombol +1 di bawah untuk menambah beberapa produk sekaligus."
              : "Lengkapi informasi detail produk, kategori, dan foto menu."}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} aria-busy={busy} className="space-y-5">
        <fieldset disabled={busy} className="space-y-5 disabled:opacity-80">
          {drafts.map((draft, index) => (
            <div
              key={draft.localId}
              className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-4 shadow-2xs"
            >
              {mode === "create" && (
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-[#222222] text-white text-xs font-bold">
                      {index + 1}
                    </span>
                    <span className="text-xs font-bold text-neutral-900">
                      {draft.name.trim() || `Produk #${index + 1}`}
                    </span>
                  </div>

                  {drafts.length > 1 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRemoveDraftRow(draft.localId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7 space-y-4">
                  <div>
                    <label className="block mb-1.5 text-xs font-semibold text-slate-700">
                      Nama Produk <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Package className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        value={draft.name}
                        onChange={(e) =>
                          updateDraftField(
                            draft.localId,
                            "name",
                            e.target.value,
                          )
                        }
                        placeholder="Contoh: Croissant Butter Special"
                        required
                        className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900 disabled:cursor-not-allowed"
                      />
                    </div>
                  </div>

                  {mode === "edit" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block mb-1.5 text-xs font-semibold text-slate-700">
                          SKU Produk
                        </label>
                        <div className="flex items-center justify-between px-3.5 py-2.5 text-sm bg-slate-100/80 border border-slate-200 rounded-xl text-neutral-800 font-mono">
                          <span>{initialProduct?.sku || "-"}</span>
                          {initialProduct?.sku && (
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyText(initialProduct.sku, "SKU")
                              }
                              className="text-slate-400 hover:text-neutral-900 cursor-pointer disabled:cursor-not-allowed"
                              title="Salin SKU"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="block mb-1.5 text-xs font-semibold text-slate-700">
                          Barcode (EAN-13)
                        </label>
                        <div className="flex items-center justify-between px-3.5 py-2.5 text-sm bg-slate-100/80 border border-slate-200 rounded-xl text-neutral-800 font-mono">
                          <span className="inline-flex items-center gap-1.5">
                            <Barcode className="w-4 h-4 text-slate-400" />
                            {initialProduct?.barcode || "-"}
                          </span>
                          {initialProduct?.barcode && (
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyText(
                                  initialProduct.barcode!,
                                  "Barcode",
                                )
                              }
                              className="text-slate-400 hover:text-neutral-900 cursor-pointer disabled:cursor-not-allowed"
                              title="Salin Barcode"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <CategorySelectWithManage
                    value={draft.categoryId}
                    onChange={(val) =>
                      updateDraftField(draft.localId, "categoryId", val)
                    }
                  />

                  <div>
                    <label className="block mb-1.5 text-xs font-semibold text-slate-700">
                      Deskripsi (Opsional)
                    </label>
                    <textarea
                      rows={3}
                      value={draft.description}
                      onChange={(e) =>
                        updateDraftField(
                          draft.localId,
                          "description",
                          e.target.value,
                        )
                      }
                      placeholder="Catatan komposisi atau keterangan menu..."
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900 resize-none disabled:cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block mb-1.5 text-xs font-semibold text-slate-700">
                      Status Produk
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      {(["ACTIVE", "INACTIVE"] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            updateDraftField(draft.localId, "status", st)
                          }
                          className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer disabled:cursor-not-allowed ${
                            draft.status === st
                              ? "bg-[#222222] text-white border-[#222222]"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-neutral-100"
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-3">
                  <label className="block text-xs font-semibold text-slate-700">
                    Foto Produk
                  </label>

                  <label
                    className={`relative flex flex-col items-center justify-center aspect-[4/3] w-full rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 transition-colors overflow-hidden ${
                      busy
                        ? "cursor-not-allowed opacity-70"
                        : "hover:bg-neutral-50 hover:border-neutral-400 cursor-pointer"
                    }`}
                  >
                    {draft.imagePreview ? (
                      <img
                        src={draft.imagePreview}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center text-center p-4">
                        <Upload className="w-6 h-6 text-slate-400 mb-2" />
                        <p className="text-xs font-semibold text-neutral-800">
                          Klik untuk unggah foto
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          PNG, JPG, atau WebP (Maks. 5MB)
                        </p>
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={busy}
                      onChange={(e) => handleDraftImageChange(draft.localId, e)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
          ))}
        </fieldset>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          {mode === "create" ? (
            <button
              type="button"
              onClick={handleAddDraftRow}
              disabled={busy}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-neutral-900 bg-white border border-dashed border-slate-300 hover:border-neutral-900 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-slate-300 disabled:hover:bg-white"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Baris Produk (+1)</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center justify-end gap-2.5">
            <Link
              href={backHref}
              aria-disabled={busy}
              tabIndex={busy ? -1 : undefined}
              className={`px-4 py-2.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors ${
                busy ? "opacity-50 pointer-events-none cursor-not-allowed" : ""
              }`}
            >
              Batal
            </Link>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#222222] hover:bg-black rounded-xl transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:bg-[#222222]"
            >
              {busy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>
                {busy
                  ? "Menyimpan..."
                  : mode === "create"
                    ? drafts.length > 1
                      ? `Simpan ${drafts.length} Produk`
                      : "Simpan Produk"
                    : "Simpan Perubahan"}
              </span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
