"use client";

import React, { useState } from "react";
import toast from "react-hot-toast";
import { Save, Trash2, Check } from "lucide-react";
import {
  useCreateBranch,
  useUpdateBranch,
  useDeleteBranch,
} from "@/hooks/useBranches";
import { BranchItem } from "@/services/branchService";
import { BaseModal } from "@/app/components/ui/BaseModal";
import HoldButton from "@/app/components/ui/HoldButton";

interface BranchFormState {
  name: string;
  code: string;
  address: string;
  phone: string;
  isActive: boolean;
}

interface BranchFormModalsProps {
  isFormOpen: boolean;
  editingBranch: BranchItem | null;
  onCloseForm: () => void;
  deletingBranch: BranchItem | null;
  onCloseDelete: () => void;
}

export default function BranchFormModals({
  isFormOpen,
  editingBranch,
  onCloseForm,
  deletingBranch,
  onCloseDelete,
}: BranchFormModalsProps) {
  const [formState, setFormState] = useState<BranchFormState>(() => ({
    name: editingBranch?.name ?? "",
    code: editingBranch?.code ?? "",
    address: editingBranch?.address ?? "",
    phone: editingBranch?.phone ?? "",
    isActive: editingBranch?.isActive ?? true,
  }));

  const { mutate: createBranch, isPending: isCreating } = useCreateBranch();
  const { mutate: updateBranch, isPending: isUpdating } = useUpdateBranch();
  const { mutate: deleteBranch, isPending: isDeleting } = useDeleteBranch();

  const isSubmitting = isCreating || isUpdating;

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: formState.name.trim(),
      code: formState.code.trim().toUpperCase(),
      address: formState.address.trim() || null,
      phone: formState.phone.trim() || null,
      isActive: formState.isActive,
    };

    if (editingBranch) {
      updateBranch(
        { id: editingBranch.id, payload },
        { onSuccess: onCloseForm },
      );
    } else {
      createBranch(payload, {
        onSuccess: () => {
          onCloseForm();
        },
      });
    }
  };

  const handleConfirmDelete = () => {
    if (!deletingBranch) return;
    deleteBranch(deletingBranch.id);
    setTimeout(onCloseDelete, 350);
  };

  return (
    <>
      <BaseModal
        isOpen={isFormOpen}
        onClose={() => {
          if (!isSubmitting) onCloseForm();
        }}
        title={editingBranch ? "Edit Cabang" : "Tambah Cabang Baru"}
      >
        <form onSubmit={handleSubmitForm} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block mb-1.5 text-xs font-semibold text-slate-700">
                Nama Cabang <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formState.name}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="Contoh: Cabang Margonda"
                className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900"
              />
            </div>

            <div>
              <label className="block mb-1.5 text-xs font-semibold text-slate-700">
                Kode Cabang <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formState.code}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    code: e.target.value.toUpperCase(),
                  }))
                }
                placeholder="BR-01"
                className="w-full px-3.5 py-2 text-xs font-mono uppercase bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900"
              />
            </div>
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-slate-700">
              No. Telepon
            </label>
            <input
              type="text"
              value={formState.phone}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, phone: e.target.value }))
              }
              placeholder="0812xxxxxxxx"
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900"
            />
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-slate-700">
              Alamat
            </label>
            <textarea
              rows={3}
              value={formState.address}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, address: e.target.value }))
              }
              placeholder="Alamat lengkap cabang..."
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900 resize-none"
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200/80">
            <div>
              <p className="text-xs font-semibold text-neutral-900">
                Status Cabang Aktif
              </p>
              <p className="text-[11px] text-slate-500">
                Cabang aktif dapat digunakan untuk operasional &amp; transaksi.
              </p>
            </div>
            <input
              type="checkbox"
              checked={formState.isActive}
              onChange={(e) =>
                setFormState((prev) => ({
                  ...prev,
                  isActive: e.target.checked,
                }))
              }
              className="w-4 h-4 rounded border-slate-300 text-neutral-900 focus:ring-0 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onCloseForm}
              className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#222222] hover:bg-black rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {isSubmitting
                  ? "Menyimpan..."
                  : editingBranch
                    ? "Simpan Perubahan"
                    : "Simpan Cabang"}
              </span>
            </button>
          </div>
        </form>
      </BaseModal>

      <BaseModal
        isOpen={Boolean(deletingBranch)}
        onClose={() => {
          if (!isDeleting) onCloseDelete();
        }}
        title="Hapus Cabang"
      >
        <div className="space-y-4">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Apakah Anda yakin ingin menghapus cabang{" "}
            <strong className="text-neutral-900">
              {deletingBranch?.name} ({deletingBranch?.code})
            </strong>
            ? Cabang akan dinonaktifkan dan disembunyikan dari daftar aktif.
          </p>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={isDeleting}
              onClick={onCloseDelete}
              className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              Batal
            </button>

            <HoldButton
              size="sm"
              radius={12}
              holdTime={1400}
              resetAfter={0}
              disabled={isDeleting}
              backgroundColor="#222222"
              fillColor="#e11d48"
              textColor="#ffffff"
              fillTextColor="#ffffff"
              icon={<Trash2 className="w-3.5 h-3.5" />}
              doneIcon={<Check className="w-3.5 h-3.5" />}
              doneLabel="Terhapus"
              onTap={() =>
                toast("Tekan dan tahan tombol untuk menghapus cabang", {
                  icon: "👆",
                })
              }
              onHold={handleConfirmDelete}
              className="text-xs font-semibold"
            >
              Tahan untuk Hapus
            </HoldButton>
          </div>
        </div>
      </BaseModal>
    </>
  );
}
