"use client";

import React, { useState } from "react";
import {
  Percent,
  Tag,
  TicketPercent,
  Plus,
  Pencil,
  Trash2,
  Power,
  Loader2,
  Share2,
} from "lucide-react";
import { BaseModal } from "@/app/components/ui/BaseModal";
import CurrencyInput from "@/app/components/ui/CurrencyInput";
import {
  usePromotionMutations,
  usePromotions,
} from "@/hooks/useTransactions";
import {
  DiscountRecord,
  DiscountType,
  SalesChannelRecord,
  TaxRecord,
  VoucherRecord,
  formatRupiah,
} from "@/types/transactionTypes";

type PromoSubTab = "discounts" | "taxes" | "vouchers" | "channels";

export default function PromotionsPanel() {
  const { data, isLoading } = usePromotions(true);
  const mutations = usePromotionMutations();

  const [activeSubTab, setActiveSubTab] = useState<PromoSubTab>("discounts");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [discountName, setDiscountName] = useState("");
  const [discountType, setDiscountType] = useState<DiscountType>("PERCENTAGE");
  const [discountValue, setDiscountValue] = useState("");

  const [taxName, setTaxName] = useState("");
  const [taxRate, setTaxRate] = useState("");

  const [voucherCode, setVoucherCode] = useState("");
  const [voucherName, setVoucherName] = useState("");
  const [voucherType, setVoucherType] = useState<DiscountType>("PERCENTAGE");
  const [voucherValue, setVoucherValue] = useState("");
  const [voucherMinPurchase, setVoucherMinPurchase] = useState("");
  const [voucherMaxDiscount, setVoucherMaxDiscount] = useState("");
  const [voucherUsageLimit, setVoucherUsageLimit] = useState("");

  const [channelName, setChannelName] = useState("");
  const [channelCode, setChannelCode] = useState("");

  const resetForms = () => {
    setEditingId(null);
    setDiscountName("");
    setDiscountType("PERCENTAGE");
    setDiscountValue("");
    setTaxName("");
    setTaxRate("");
    setVoucherCode("");
    setVoucherName("");
    setVoucherType("PERCENTAGE");
    setVoucherValue("");
    setVoucherMinPurchase("");
    setVoucherMaxDiscount("");
    setVoucherUsageLimit("");
    setChannelName("");
    setChannelCode("");
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    resetForms();
  };

  const openCreateModal = () => {
    resetForms();
    setIsModalOpen(true);
  };

  const openEditDiscount = (item: DiscountRecord) => {
    resetForms();
    setEditingId(item.id);
    setDiscountName(item.name);
    setDiscountType(item.type);
    setDiscountValue(String(item.value));
    setIsModalOpen(true);
  };

  const openEditTax = (item: TaxRecord) => {
    resetForms();
    setEditingId(item.id);
    setTaxName(item.name);
    setTaxRate(String(item.rate));
    setIsModalOpen(true);
  };

  const openEditVoucher = (item: VoucherRecord) => {
    resetForms();
    setEditingId(item.id);
    setVoucherCode(item.code);
    setVoucherName(item.name ?? "");
    setVoucherType(item.type);
    setVoucherValue(String(item.value));
    setVoucherMinPurchase(
      item.minimumPurchase ? String(item.minimumPurchase) : "",
    );
    setVoucherMaxDiscount(
      item.maxDiscountAmount ? String(item.maxDiscountAmount) : "",
    );
    setVoucherUsageLimit(item.usageLimit ? String(item.usageLimit) : "");
    setIsModalOpen(true);
  };

  const openEditChannel = (item: SalesChannelRecord) => {
    resetForms();
    setEditingId(item.id);
    setChannelName(item.name);
    setChannelCode(item.code);
    setIsModalOpen(true);
  };

  const handleSaveChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!channelName.trim() || !channelCode.trim()) return;
    const payload = {
      name: channelName.trim(),
      code: channelCode.trim().toUpperCase().replace(/\s+/g, "_"),
    };
    if (editingId) {
      await mutations.updateSalesChannel.mutateAsync({
        id: editingId,
        payload,
      });
    } else {
      await mutations.createSalesChannel.mutateAsync({
        ...payload,
        isActive: true,
      });
    }
    handleCloseModal();
  };

  const handleSaveDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!discountName.trim() || !discountValue) return;
    const payload = {
      name: discountName.trim(),
      type: discountType,
      value: Number(discountValue),
    };
    if (editingId) {
      await mutations.updateDiscount.mutateAsync({ id: editingId, payload });
    } else {
      await mutations.createDiscount.mutateAsync({
        ...payload,
        isActive: true,
      });
    }
    handleCloseModal();
  };

  const handleSaveTax = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taxName.trim() || taxRate === "") return;
    const payload = {
      name: taxName.trim(),
      rate: Number(taxRate),
    };
    if (editingId) {
      await mutations.updateTax.mutateAsync({ id: editingId, payload });
    } else {
      await mutations.createTax.mutateAsync({ ...payload, isActive: true });
    }
    handleCloseModal();
  };

  const handleSaveVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voucherCode.trim() || !voucherValue) return;
    const payload = {
      code: voucherCode.trim().toUpperCase(),
      name: voucherName.trim() || null,
      type: voucherType,
      value: Number(voucherValue),
      minimumPurchase: voucherMinPurchase ? Number(voucherMinPurchase) : null,
      maxDiscountAmount: voucherMaxDiscount ? Number(voucherMaxDiscount) : null,
      usageLimit: voucherUsageLimit ? Number(voucherUsageLimit) : null,
    };
    if (editingId) {
      await mutations.updateVoucher.mutateAsync({ id: editingId, payload });
    } else {
      await mutations.createVoucher.mutateAsync({
        ...payload,
        isActive: true,
      });
    }
    handleCloseModal();
  };

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 rounded-2xl bg-white border border-slate-200/80"
            />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-white border border-slate-200/80" />
      </div>
    );
  }

  const discounts = data?.discounts ?? [];
  const taxes = data?.taxes ?? [];
  const vouchers = data?.vouchers ?? [];
  const channels = data?.channels ?? [];

  const activeDiscounts = discounts.filter((d) => d.isActive).length;
  const activeTaxes = taxes.filter((t) => t.isActive).length;
  const activeVouchers = vouchers.filter((v) => v.isActive).length;
  const activeChannels = channels.filter((c) => c.isActive).length;

  const ctaLabel =
    activeSubTab === "discounts"
      ? "Tambah Diskon"
      : activeSubTab === "taxes"
        ? "Tambah Pajak"
        : activeSubTab === "vouchers"
          ? "Tambah Voucher"
          : "Tambah Channel";

  const modalTitle = editingId
    ? activeSubTab === "discounts"
      ? "Edit Diskon"
      : activeSubTab === "taxes"
        ? "Edit Pajak"
        : activeSubTab === "vouchers"
          ? "Edit Voucher"
          : "Edit Channel"
    : ctaLabel;

  const isSubmitting =
    mutations.createDiscount.isPending ||
    mutations.updateDiscount.isPending ||
    mutations.createTax.isPending ||
    mutations.updateTax.isPending ||
    mutations.createVoucher.isPending ||
    mutations.updateVoucher.isPending ||
    mutations.createSalesChannel.isPending ||
    mutations.updateSalesChannel.isPending;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Diskon Aktif</p>
            <p className="text-2xl font-bold text-neutral-900 mt-1">
              {activeDiscounts}{" "}
              <span className="text-xs font-medium text-slate-400">
                / {discounts.length}
              </span>
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-neutral-100 text-neutral-900 flex items-center justify-center">
            <Tag className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Pajak Aktif</p>
            <p className="text-2xl font-bold text-neutral-900 mt-1">
              {activeTaxes}{" "}
              <span className="text-xs font-medium text-slate-400">
                / {taxes.length}
              </span>
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-neutral-100 text-neutral-900 flex items-center justify-center">
            <Percent className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Voucher Aktif</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">
              {activeVouchers}{" "}
              <span className="text-xs font-medium text-slate-400">
                / {vouchers.length}
              </span>
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <TicketPercent className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Channel Aktif</p>
            <p className="text-2xl font-bold text-amber-700 mt-1">
              {activeChannels}{" "}
              <span className="text-xs font-medium text-slate-400">
                / {channels.length}
              </span>
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <Share2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                {
                  id: "discounts",
                  label: "Diskon",
                  count: discounts.length,
                  icon: Tag,
                },
                {
                  id: "taxes",
                  label: "Pajak",
                  count: taxes.length,
                  icon: Percent,
                },
                {
                  id: "vouchers",
                  label: "Voucher",
                  count: vouchers.length,
                  icon: TicketPercent,
                },
                {
                  id: "channels",
                  label: "Channel Penjualan",
                  count: channels.length,
                  icon: Share2,
                },
              ] as const
            ).map(({ id, label, count, icon: Icon }) => {
              const active = activeSubTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveSubTab(id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? "bg-[#222222] text-white"
                      : "bg-slate-50 text-slate-600 hover:bg-neutral-100 hover:text-neutral-900"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                  <span
                    className={`px-1.5 py-0.5 text-[10px] rounded-md ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-white text-slate-500 border border-slate-200/70"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#222222] hover:bg-black text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{ctaLabel}</span>
          </button>
        </div>

        {activeSubTab === "discounts" && (
          <div>
            {discounts.length === 0 ? (
              <div className="py-14 px-6 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                  <Tag className="w-5 h-5" />
                </div>
                <p className="text-sm font-bold text-neutral-900">
                  Belum ada diskon
                </p>
                <p className="text-xs text-slate-400 mt-1 max-w-xs">
                  Tambahkan diskon persentase atau nominal agar kasir bisa
                  memilihnya saat checkout.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-5">Nama Diskon</th>
                      <th className="py-3 px-4">Tipe</th>
                      <th className="py-3 px-4">Nilai</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {discounts.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/60">
                        <td className="py-3.5 px-5 font-bold text-neutral-900">
                          {d.name}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500">
                          {d.type === "PERCENTAGE" ? "Persentase" : "Nominal"}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-neutral-900">
                          {d.type === "PERCENTAGE"
                            ? `${d.value}%`
                            : formatRupiah(d.value)}
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() =>
                              mutations.toggleDiscount.mutate({
                                id: d.id,
                                isActive: !d.isActive,
                              })
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                              d.isActive
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-slate-100 text-slate-500 border-slate-200"
                            }`}
                          >
                            <Power className="w-3 h-3" />
                            <span>{d.isActive ? "Aktif" : "Nonaktif"}</span>
                          </button>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditDiscount(d)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer"
                              title="Edit diskon"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                mutations.deleteDiscount.mutate(d.id)
                              }
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Hapus diskon"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeSubTab === "taxes" && (
          <div>
            {taxes.length === 0 ? (
              <div className="py-14 px-6 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                  <Percent className="w-5 h-5" />
                </div>
                <p className="text-sm font-bold text-neutral-900">
                  Belum ada pajak
                </p>
                <p className="text-xs text-slate-400 mt-1 max-w-xs">
                  Tambahkan tarif pajak (misal PPN 11% atau PB1 10%) untuk
                  otomatis dihitung saat checkout.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-5">Nama Pajak</th>
                      <th className="py-3 px-4">Tarif</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {taxes.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/60">
                        <td className="py-3.5 px-5 font-bold text-neutral-900">
                          {t.name}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-neutral-900">
                          {t.rate}%
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() =>
                              mutations.toggleTax.mutate({
                                id: t.id,
                                isActive: !t.isActive,
                              })
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                              t.isActive
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-slate-100 text-slate-500 border-slate-200"
                            }`}
                          >
                            <Power className="w-3 h-3" />
                            <span>{t.isActive ? "Aktif" : "Nonaktif"}</span>
                          </button>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditTax(t)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer"
                              title="Edit pajak"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => mutations.deleteTax.mutate(t.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Hapus pajak"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeSubTab === "vouchers" && (
          <div>
            {vouchers.length === 0 ? (
              <div className="py-14 px-6 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                  <TicketPercent className="w-5 h-5" />
                </div>
                <p className="text-sm font-bold text-neutral-900">
                  Belum ada voucher
                </p>
                <p className="text-xs text-slate-400 mt-1 max-w-xs">
                  Buat kode voucher promo yang dapat dimasukkan kasir pada layar
                  pembayaran POS.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-5">Kode &amp; Nama</th>
                      <th className="py-3 px-4">Potongan</th>
                      <th className="py-3 px-4">Syarat</th>
                      <th className="py-3 px-4">Pemakaian</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {vouchers.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50/60">
                        <td className="py-3.5 px-5">
                          <span className="px-2 py-0.5 rounded-md bg-neutral-900 text-white text-[11px] font-bold">
                            {v.code}
                          </span>
                          {v.name && (
                            <p className="text-[11px] text-slate-500 mt-1">
                              {v.name}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-neutral-900">
                          {v.type === "PERCENTAGE"
                            ? `${v.value}%`
                            : formatRupiah(v.value)}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 text-[11px]">
                          <div>
                            Min:{" "}
                            {v.minimumPurchase
                              ? formatRupiah(v.minimumPurchase)
                              : "-"}
                          </div>
                          <div>
                            Maks:{" "}
                            {v.maxDiscountAmount
                              ? formatRupiah(v.maxDiscountAmount)
                              : "-"}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-neutral-800">
                          {v.usedCount}
                          {v.usageLimit ? ` / ${v.usageLimit}` : ""}
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() =>
                              mutations.toggleVoucher.mutate({
                                id: v.id,
                                isActive: !v.isActive,
                              })
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                              v.isActive
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-slate-100 text-slate-500 border-slate-200"
                            }`}
                          >
                            <Power className="w-3 h-3" />
                            <span>{v.isActive ? "Aktif" : "Nonaktif"}</span>
                          </button>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditVoucher(v)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer"
                              title="Edit voucher"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                mutations.deleteVoucher.mutate(v.id)
                              }
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Hapus voucher"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeSubTab === "channels" && (
          <div className="p-5">
            {channels.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-10">
                Belum ada channel penjualan. Klik &ldquo;Tambah Channel&rdquo;
                untuk menambahkan ShopeeFood, GrabFood, GoFood, dll.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 pr-4">Nama Channel</th>
                      <th className="py-2.5 px-4">Kode</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 pl-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {channels.map((ch) => (
                      <tr key={ch.id} className="hover:bg-slate-50/60">
                        <td className="py-3 pr-4 font-bold text-neutral-900">
                          {ch.name}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[11px] font-semibold">
                            {ch.code}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                              ch.isActive
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-slate-100 text-slate-500 border-slate-200"
                            }`}
                          >
                            {ch.isActive ? "Aktif" : "Nonaktif"}
                          </span>
                        </td>
                        <td className="py-3 pl-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                mutations.toggleSalesChannel.mutate({
                                  id: ch.id,
                                  isActive: !ch.isActive,
                                })
                              }
                              className="p-1.5 rounded-lg text-slate-400 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer"
                              title={ch.isActive ? "Nonaktifkan" : "Aktifkan"}
                            >
                              <Power className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditChannel(ch)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer"
                              title="Edit channel"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                mutations.deleteSalesChannel.mutate(ch.id)
                              }
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Hapus channel"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      <BaseModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={modalTitle}
      >
        {activeSubTab === "discounts" && (
          <form onSubmit={handleSaveDiscount} className="space-y-4 text-xs">
            <div>
              <label className="block mb-1.5 font-semibold text-slate-700">
                Nama Diskon
              </label>
              <input
                type="text"
                required
                value={discountName}
                onChange={(e) => setDiscountName(e.target.value)}
                placeholder="Contoh: Promo Weekend 10%"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block mb-1.5 font-semibold text-slate-700">
                  Tipe Diskon
                </label>
                <select
                  value={discountType}
                  onChange={(e) => {
                    setDiscountType(e.target.value as DiscountType);
                    setDiscountValue("");
                  }}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900"
                >
                  <option value="PERCENTAGE">Persentase (%)</option>
                  <option value="FIXED_AMOUNT">Nominal (Rp)</option>
                </select>
              </div>

              <div>
                <label className="block mb-1.5 font-semibold text-slate-700">
                  Nilai Diskon
                </label>
                {discountType === "FIXED_AMOUNT" ? (
                  <CurrencyInput
                    required
                    value={discountValue}
                    onChange={setDiscountValue}
                    placeholder="10.000"
                  />
                ) : (
                  <input
                    type="number"
                    min={1}
                    max={100}
                    step="0.01"
                    required
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    placeholder="1 - 100"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900"
                  />
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleCloseModal}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl bg-[#222222] hover:bg-black text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                {isSubmitting && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>{editingId ? "Perbarui Diskon" : "Simpan Diskon"}</span>
              </button>
            </div>
          </form>
        )}

        {activeSubTab === "taxes" && (
          <form onSubmit={handleSaveTax} className="space-y-4 text-xs">
            <div>
              <label className="block mb-1.5 font-semibold text-slate-700">
                Nama Pajak
              </label>
              <input
                type="text"
                required
                value={taxName}
                onChange={(e) => setTaxName(e.target.value)}
                placeholder="Contoh: PPN 11%"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
              />
            </div>

            <div>
              <label className="block mb-1.5 font-semibold text-slate-700">
                Tarif Pajak (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.01"
                required
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                placeholder="Contoh: 11"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleCloseModal}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl bg-[#222222] hover:bg-black text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                {isSubmitting && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>{editingId ? "Perbarui Pajak" : "Simpan Pajak"}</span>
              </button>
            </div>
          </form>
        )}

        {activeSubTab === "vouchers" && (
          <form onSubmit={handleSaveVoucher} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block mb-1.5 font-semibold text-slate-700">
                  Kode Voucher
                </label>
                <input
                  type="text"
                  required
                  value={voucherCode}
                  onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
                  placeholder="Contoh: HEMAT10"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
                />
              </div>

              <div>
                <label className="block mb-1.5 font-semibold text-slate-700">
                  Nama Voucher (Opsional)
                </label>
                <input
                  type="text"
                  value={voucherName}
                  onChange={(e) => setVoucherName(e.target.value)}
                  placeholder="Contoh: Voucher Member Baru"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block mb-1.5 font-semibold text-slate-700">
                  Tipe Potongan
                </label>
                <select
                  value={voucherType}
                  onChange={(e) => {
                    setVoucherType(e.target.value as DiscountType);
                    setVoucherValue("");
                  }}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900"
                >
                  <option value="PERCENTAGE">Persentase (%)</option>
                  <option value="FIXED_AMOUNT">Nominal (Rp)</option>
                </select>
              </div>

              <div>
                <label className="block mb-1.5 font-semibold text-slate-700">
                  Nilai Potongan
                </label>
                {voucherType === "FIXED_AMOUNT" ? (
                  <CurrencyInput
                    required
                    value={voucherValue}
                    onChange={setVoucherValue}
                    placeholder="15.000"
                  />
                ) : (
                  <input
                    type="number"
                    min={1}
                    max={100}
                    step="0.01"
                    required
                    value={voucherValue}
                    onChange={(e) => setVoucherValue(e.target.value)}
                    placeholder="1 - 100"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900"
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block mb-1.5 font-semibold text-slate-700">
                  Min. Belanja (Opsional)
                </label>
                <CurrencyInput
                  value={voucherMinPurchase}
                  onChange={setVoucherMinPurchase}
                  placeholder="50.000"
                />
              </div>
              <div>
                <label className="block mb-1.5 font-semibold text-slate-700">
                  Maks. Potongan (Opsional)
                </label>
                <CurrencyInput
                  value={voucherMaxDiscount}
                  onChange={setVoucherMaxDiscount}
                  placeholder="25.000"
                />
              </div>
            </div>

            <div>
              <label className="block mb-1.5 font-semibold text-slate-700">
                Kuota Penggunaan (Opsional)
              </label>
              <input
                type="number"
                min={1}
                value={voucherUsageLimit}
                onChange={(e) => setVoucherUsageLimit(e.target.value)}
                placeholder="Kosongkan jika tanpa batas"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleCloseModal}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl bg-[#222222] hover:bg-black text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                {isSubmitting && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>{editingId ? "Perbarui Voucher" : "Simpan Voucher"}</span>
              </button>
            </div>
          </form>
        )}

        {activeSubTab === "channels" && (
          <form onSubmit={handleSaveChannel} className="space-y-4 text-xs">
            <div>
              <label className="block mb-1.5 font-semibold text-slate-700">
                Nama Channel
              </label>
              <input
                type="text"
                required
                value={channelName}
                onChange={(e) => {
                  const val = e.target.value;
                  setChannelName(val);
                  if (!editingId) {
                    const suggested = val
                      .trim()
                      .toUpperCase()
                      .replace(/[^A-Z0-9]+/g, "_")
                      .replace(/^_|_$/g, "");
                    setChannelCode(suggested);
                  }
                }}
                placeholder="Contoh: GoFood, ShopeeFood, GrabFood, TikTok"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
              />
            </div>

            <div>
              <label className="block mb-1.5 font-semibold text-slate-700">
                Kode Channel (untuk CSV / AI)
              </label>
              <input
                type="text"
                required
                value={channelCode}
                onChange={(e) =>
                  setChannelCode(
                    e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""),
                  )
                }
                placeholder="Contoh: GOFOOD, SHOPEE, GRAB"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold font-mono text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Huruf kapital, angka, underscore, atau strip. Dipakai untuk
                pencocokan otomatis saat import CSV AI.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleCloseModal}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl bg-[#222222] hover:bg-black text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                {isSubmitting && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>
                  {editingId ? "Perbarui Channel" : "Simpan Channel"}
                </span>
              </button>
            </div>
          </form>
        )}
      </BaseModal>
    </div>
  );
}
