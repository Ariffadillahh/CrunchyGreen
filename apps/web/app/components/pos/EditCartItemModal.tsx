"use client";

import React, { useState, useEffect } from "react";
import { BaseModal } from "@/app/components/ui/BaseModal";
import { CartItem } from "../../../types/posTypes";

interface EditCartItemModalProps {
  item: CartItem | null;
  onClose: () => void;
  onSave: (
    target: CartItem,
    updated: {
      size: "Small" | "Medium" | "Large";
      quantity: number;
      notes: string;
    },
  ) => void;
}

export default function EditCartItemModal({
  item,
  onClose,
  onSave,
}: EditCartItemModalProps) {
  const [size, setSize] = useState<"Small" | "Medium" | "Large">("Medium");
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (item) {
      setSize(item.size);
      setQuantity(item.quantity);
      setNotes(item.notes === "None" ? "" : item.notes);
    }
  }, [item]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    onSave(item, {
      size,
      quantity,
      notes: notes.trim() || "None",
    });
  };

  return (
    <BaseModal
      isOpen={Boolean(item)}
      onClose={onClose}
      title={item ? `Edit ${item.product.name}` : "Edit Item"}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block mb-1.5 text-xs font-semibold text-slate-700">
            Ukuran (Size)
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(["Small", "Medium", "Large"] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setSize(sz)}
                className={`py-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  size === sz
                    ? "bg-[#222222] text-white border-[#222222]"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block mb-1.5 text-xs font-semibold text-slate-700">
            Jumlah (Quantity)
          </label>
          <input
            type="number"
            min={0}
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900"
          />
        </div>

        <div>
          <label className="block mb-1.5 text-xs font-semibold text-slate-700">
            Catatan (Notes)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: Pedas sedang, tanpa bawang..."
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-semibold text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            className="px-5 py-2.5 text-xs font-semibold text-white bg-[#222222] hover:bg-black rounded-xl cursor-pointer"
          >
            Simpan Perubahan
          </button>
        </div>
      </form>
    </BaseModal>
  );
}
