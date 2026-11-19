"use client";

import React, { useState } from "react";
import {
  FolderOpen,
  Plus,
  Settings2,
  Pencil,
  Trash2,
  Check,
  X,
} from "lucide-react";
import {
  useCategories,
  useCreateCategory,
  useUpdateCategory,
  useDeleteCategory,
} from "@/hooks/useCategories";
import { BaseModal } from "@/app/components/ui/BaseModal";

interface CategorySelectWithManageProps {
  value: string;
  onChange: (categoryId: string) => void;
}

export default function CategorySelectWithManage({
  value,
  onChange,
}: CategorySelectWithManageProps) {
  const { data: categories = [], isLoading } = useCategories();
  const { mutate: createCategory, isPending: isCreating } = useCreateCategory();
  const { mutate: updateCategory, isPending: isUpdating } = useUpdateCategory();
  const { mutate: deleteCategory, isPending: isDeleting } = useDeleteCategory();

  const [isManageModalOpen, setIsManageModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");

  const handleQuickCreate = () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed || isCreating) return;

    createCategory(
      { name: trimmed },
      {
        onSuccess: (created) => {
          setNewCategoryName("");
          if (created?.id) {
            onChange(created.id);
          }
        },
      },
    );
  };

  const handleSaveEdit = (id: string) => {
    const trimmed = editingName.trim();
    if (!trimmed || isUpdating) return;

    updateCategory(
      { id, payload: { name: trimmed } },
      {
        onSuccess: () => {
          setEditingId(null);
          setEditingName("");
        },
      },
    );
  };

  const handleDelete = (id: string) => {
    deleteCategory(id, {
      onSuccess: () => {
        if (value === id) onChange("");
      },
    });
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-xs font-semibold text-slate-700">
          Kategori Produk
        </label>
        <button
          type="button"
          onClick={() => setIsManageModalOpen(true)}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-900 hover:underline cursor-pointer"
        >
          <Settings2 className="w-3 h-3" />
          <span>Kelola / Tambah Kategori</span>
        </button>
      </div>

      <div className="relative">
        <FolderOpen className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={isLoading}
          className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900 transition-all cursor-pointer"
        >
          <option value="">-- Tanpa Kategori --</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      {/* Modal Manajemen Kategori Inline (Tanpa nested <form>) */}
      <BaseModal
        isOpen={isManageModalOpen}
        onClose={() => {
          setIsManageModalOpen(false);
          setEditingId(null);
        }}
        title="Kelola Kategori Produk"
      >
        <div className="space-y-4">
          {/* Input Tambah Kategori Cepat */}
          <div className="flex gap-2">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.stopPropagation();
                  handleQuickCreate();
                }
              }}
              placeholder="Nama kategori baru..."
              maxLength={100}
              className="flex-1 px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
            />
            <button
              type="button"
              onClick={handleQuickCreate}
              disabled={isCreating || newCategoryName.trim().length < 2}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#222222] hover:bg-black rounded-xl disabled:opacity-40 transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isCreating ? "..." : "Tambah"}</span>
            </button>
          </div>

          {/* Daftar Kategori yang Ada */}
          <div className="border-t border-slate-100 pt-3 space-y-2 max-h-64 overflow-y-auto custom-scrollbar">
            {categories.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">
                Belum ada kategori dibuat.
              </p>
            ) : (
              categories.map((cat) => {
                const isEditing = editingId === cat.id;

                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70"
                  >
                    {isEditing ? (
                      <div className="flex-1 flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              e.stopPropagation();
                              handleSaveEdit(cat.id);
                            }
                          }}
                          autoFocus
                          className="flex-1 px-2.5 py-1 text-xs bg-white border border-neutral-900 rounded-lg text-neutral-900 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleSaveEdit(cat.id)}
                          className="p-1.5 rounded-lg bg-[#222222] text-white hover:bg-black cursor-pointer"
                          title="Simpan"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-neutral-900 cursor-pointer"
                          title="Batal"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-neutral-900 truncate">
                            {cat.name}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {cat._count?.products ?? 0} produk
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(cat.id);
                              setEditingName(cat.name);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-neutral-900 hover:bg-white transition-colors cursor-pointer"
                            title="Edit kategori"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => handleDelete(cat.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Hapus kategori"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </BaseModal>
    </div>
  );
}
