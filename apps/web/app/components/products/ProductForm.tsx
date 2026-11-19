"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Save,
  Upload,
  Barcode,
  Package,
  Sparkles,
  Copy,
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
  onSubmit: (payload: UpsertProductFormPayload, resetForm: () => void) => void;
}

export default function ProductForm({
  mode,
  initialProduct,
  backHref,
  isSubmitting,
  onSubmit,
}: ProductFormProps) {
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<ProductStatus>("ACTIVE");

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const resetForm = useCallback(() => {
    setName("");
    setCategoryId("");
    setDescription("");
    setStatus("ACTIVE");
    setImageFile(null);
    setImagePreview(null);
  }, []);

  useEffect(() => {
    if (mode === "edit" && initialProduct) {
      setName(initialProduct.name || "");
      setCategoryId(initialProduct.categoryId || "");
      setDescription(initialProduct.description || "");
      setStatus(initialProduct.status || "ACTIVE");
      setImageFile(null);
      setImagePreview(initialProduct.image || null);
    } else if (mode === "create") {
      resetForm();
    }
  }, [mode, initialProduct, resetForm]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} berhasil disalin`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    onSubmit(
      {
        name: name.trim(),
        sku: initialProduct?.sku || "",
        barcode: initialProduct?.barcode || "",
        categoryId,
        description: description.trim(),
        status,
        imageFile,
      },
      resetForm,
    );
  };

  return (
    <div className="space-y-5 pb-10">
      <div className="flex items-center gap-3">
        <Link
          href={backHref}
          className="flex items-center justify-center w-9 h-9 rounded-xl bg-white border border-slate-200/80 text-slate-600 hover:text-neutral-900 hover:bg-slate-50 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-lg font-bold text-neutral-900">
            {mode === "create" ? "Tambah Produk Baru" : "Edit Produk"}
          </h1>
          <p className="text-xs text-slate-500">
            Lengkapi informasi detail produk, kategori, dan foto menu.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
      >
        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-5 space-y-4">
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-slate-700">
              Nama Produk <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Package className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Croissant Butter Special"
                required
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
              />
            </div>
          </div>

          {mode === "create" ? (
            <></>
          ) : (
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
                      onClick={() => handleCopyText(initialProduct.sku, "SKU")}
                      className="text-slate-400 hover:text-neutral-900 cursor-pointer"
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
                        handleCopyText(initialProduct.barcode!, "Barcode")
                      }
                      className="text-slate-400 hover:text-neutral-900 cursor-pointer"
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
            value={categoryId}
            onChange={setCategoryId}
          />

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-slate-700">
              Deskripsi (Opsional)
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Catatan komposisi atau keterangan menu..."
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900 resize-none"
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
                  onClick={() => setStatus(st)}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    status === st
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

        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-3">
            <label className="block text-xs font-semibold text-slate-700">
              Foto Produk
            </label>

            <label className="relative flex flex-col items-center justify-center aspect-[4/3] w-full rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 hover:bg-neutral-50 hover:border-neutral-400 transition-colors overflow-hidden cursor-pointer">
              {imagePreview ? (
                <img
                  src={imagePreview}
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
                onChange={handleImageChange}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <Link
              href={backHref}
              className="px-4 py-2.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
            >
              Batal
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#222222] hover:bg-black rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {isSubmitting
                  ? "Menyimpan..."
                  : mode === "create"
                    ? "Simpan Produk"
                    : "Simpan Perubahan"}
              </span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
