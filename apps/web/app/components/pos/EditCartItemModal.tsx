"use client";

import React, { useState, useEffect } from "react";
import { BaseModal } from "@/app/components/ui/BaseModal";
import { CartItem } from "@/types/posTypes";

interface EditCartItemModalProps {
  item: CartItem | null;
  onClose: () => void;
  onSave: (target: CartItem, updated: { quantity: number }) => void;
}

export default function EditCartItemModal({
  item,
  onClose,
  onSave,
}: EditCartItemModalProps) {
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (item) {
      setQuantity(item.quantity);
    }
  }, [item]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    onSave(item, { quantity });
  };

  return (
    <BaseModal
      isOpen={Boolean(item)}
      onClose={onClose}
      title={item ? `Ubah Jumlah ${item.product.name}` : "Ubah Jumlah Item"}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block mb-1.5 text-xs font-semibold text-slate-700">
            Jumlah (Stok tersedia: {item?.product.stock ?? 0})
          </label>
          <input
            type="number"
            min={0}
            max={item?.product.stock ?? 0}
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900"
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
            Simpan
          </button>
        </div>
      </form>
    </BaseModal>
  );
}
