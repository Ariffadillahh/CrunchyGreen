"use client";

import React, { useState, useMemo } from "react";
import toast from "react-hot-toast";
import {
  Building2,
  Plus,
  Search,
  Pencil,
  Trash2,
  Check,
  MapPin,
  Phone,
  Users,
  Package,
  ReceiptText,
  Save,
} from "lucide-react";
import {
  useBranches,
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

const INITIAL_FORM: BranchFormState = {
  name: "",
  code: "",
  address: "",
  phone: "",
  isActive: true,
};

export default function BranchesPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "ACTIVE" | "INACTIVE"
  >("ALL");

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<BranchItem | null>(null);
  const [formState, setFormState] = useState<BranchFormState>(INITIAL_FORM);

  const [deletingBranch, setDeletingBranch] = useState<BranchItem | null>(null);

  const { data: branches = [], isLoading } = useBranches(true);
  const { mutate: createBranch, isPending: isCreating } = useCreateBranch();
  const { mutate: updateBranch, isPending: isUpdating } = useUpdateBranch();
  const { mutate: deleteBranch, isPending: isDeleting } = useDeleteBranch();

  const isSubmitting = isCreating || isUpdating;

  const filteredBranches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return branches.filter((branch) => {
      if (statusFilter === "ACTIVE" && !branch.isActive) return false;
      if (statusFilter === "INACTIVE" && branch.isActive) return false;
      if (!q) return true;
      return (
        branch.name.toLowerCase().includes(q) ||
        branch.code.toLowerCase().includes(q) ||
        (branch.address && branch.address.toLowerCase().includes(q)) ||
        (branch.phone && branch.phone.toLowerCase().includes(q))
      );
    });
  }, [branches, searchQuery, statusFilter]);

  const openCreateModal = () => {
    setEditingBranch(null);
    setFormState(INITIAL_FORM);
    setIsFormModalOpen(true);
  };

  const openEditModal = (branch: BranchItem) => {
    setEditingBranch(branch);
    setFormState({
      name: branch.name,
      code: branch.code,
      address: branch.address ?? "",
      phone: branch.phone ?? "",
      isActive: branch.isActive,
    });
    setIsFormModalOpen(true);
  };

  const closeFormModal = () => {
    if (isSubmitting) return;
    setIsFormModalOpen(false);
    setEditingBranch(null);
    setFormState(INITIAL_FORM);
  };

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
        {
          onSuccess: () => {
            setIsFormModalOpen(false);
            setEditingBranch(null);
          },
        },
      );
    } else {
      createBranch(payload, {
        onSuccess: () => {
          setIsFormModalOpen(false);
          setFormState(INITIAL_FORM);
        },
      });
    }
  };

  const handleConfirmDelete = () => {
    if (!deletingBranch) return;
    const targetId = deletingBranch.id;

    deleteBranch(targetId);

    setTimeout(() => {
      setDeletingBranch(null);
    }, 350);
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/80 rounded-2xl p-5">
        <div className="space-y-1">
          {isLoading ? (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 animate-pulse">
              <div className="w-3.5 h-3.5 rounded bg-neutral-300" />
              <div className="w-28 h-3 rounded bg-neutral-300" />
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 text-neutral-900 text-xs font-semibold">
              <Building2 className="w-3.5 h-3.5" />
              <span>Total {branches.length} Cabang</span>
            </div>
          )}
          <h1 className="text-lg sm:text-xl font-bold text-neutral-900 tracking-tight pt-1">
            Manajemen Cabang
          </h1>
          <p className="text-xs text-slate-500">
            Kelola daftar cabang organisasi, kode cabang, kontak, dan status
            operasional.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#222222] hover:bg-black rounded-xl transition-colors shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Cabang</span>
        </button>
      </div>

      {/* Filter & Search */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200/70 w-fit">
          {(
            [
              { id: "ALL", label: "Semua" },
              { id: "ACTIVE", label: "Aktif" },
              { id: "INACTIVE", label: "Nonaktif" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? "bg-[#222222] text-white"
                  : "text-slate-500 hover:text-neutral-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 md:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, kode, atau alamat..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-48 rounded-2xl bg-white border border-slate-200/80 animate-pulse"
            />
          ))}
        </div>
      ) : filteredBranches.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center">
          <p className="text-sm font-semibold text-neutral-900">
            Belum ada cabang ditemukan
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Klik tombol &ldquo;Tambah Cabang&rdquo; untuk membuat cabang baru.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredBranches.map((branch) => (
            <div
              key={branch.id}
              className="bg-white border border-slate-200/80 rounded-2xl p-4 flex flex-col justify-between gap-4 hover:border-neutral-300 transition-all"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block px-2 py-0.5 text-[10px] font-mono font-bold rounded-md bg-slate-100 text-slate-700">
                      {branch.code}
                    </span>
                    <h2 className="text-sm font-bold text-neutral-900 mt-1">
                      {branch.name}
                    </h2>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                      branch.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        branch.isActive ? "bg-emerald-500" : "bg-slate-400"
                      }`}
                    />
                    {branch.isActive ? "Aktif" : "Nonaktif"}
                  </span>
                </div>

                <div className="space-y-1 text-xs text-slate-500">
                  <p className="flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span className="line-clamp-2">
                      {branch.address || "Alamat belum diisi"}
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{branch.phone || "No. telepon belum diisi"}</span>
                  </p>
                </div>

                {branch._count && (
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
                    <div className="bg-slate-50 rounded-lg px-2 py-1.5 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-semibold">
                        {branch._count.members} Staff
                      </span>
                    </div>
                    <div className="bg-slate-50 rounded-lg px-2 py-1.5 flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-semibold">
                        {branch._count.branchProducts} Produk
                      </span>
                    </div>
                    <div className="bg-slate-50 rounded-lg px-2 py-1.5 flex items-center gap-1.5">
                      <ReceiptText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-semibold">
                        {branch._count.transactions} Trx
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2.5 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(branch)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-neutral-800 bg-neutral-100 hover:bg-neutral-200 transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeletingBranch(branch)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Tambah / Edit Cabang */}
      <BaseModal
        isOpen={isFormModalOpen}
        onClose={closeFormModal}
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
              onClick={closeFormModal}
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

      {/* Modal Konfirmasi Hapus Cabang */}
      <BaseModal
        isOpen={Boolean(deletingBranch)}
        onClose={() => {
          if (!isDeleting) setDeletingBranch(null);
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
              onClick={() => setDeletingBranch(null)}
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
    </div>
  );
}
