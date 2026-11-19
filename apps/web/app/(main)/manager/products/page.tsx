"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import toast from "react-hot-toast";
import { useQueryClient, useMutation, useQuery } from "@tanstack/react-query";
import {
  Search,
  Package,
  Loader2,
  Barcode,
  Tag,
  Download,
  SlidersHorizontal,
  Save,
  ArrowLeftRight,
  Boxes,
} from "lucide-react";
import {
  useInfiniteProducts,
  useSetBranchProductPricing,
} from "@/hooks/useProducts";
import { useCategories } from "@/hooks/useCategories";
import { ProductItem, ProductStatus } from "@/types/productTypes";
import { BaseModal } from "@/app/components/ui/BaseModal";
import CurrencyInput from "@/app/components/ui/CurrencyInput";
import { axiosInstance } from "@/lib/axios";
import { downloadProductBarcodePng } from "@/lib/downloadBarcode";

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount);
}

interface BranchItem {
  id: string;
  name: string;
  code?: string;
}

export default function ManagerProductsPage() {
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<ProductStatus | "">("");

  // Modal Atur Harga & Stok
  const [editingPricingProduct, setEditingPricingProduct] =
    useState<ProductItem | null>(null);
  const [priceInput, setPriceInput] = useState("");
  const [stockInput, setStockInput] = useState("0");
  const [isAvailableInput, setIsAvailableInput] = useState(true);

  // Modal Stock Transfer
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [fromBranchId, setFromBranchId] = useState("");
  const [toBranchId, setToBranchId] = useState("");
  const [transferProductId, setTransferProductId] = useState("");
  const [transferQty, setTransferQty] = useState("1");
  const [transferNotes, setTransferNotes] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data: categories = [] } = useCategories();
  const { data, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage } =
    useInfiniteProducts({
      search: debouncedSearch || undefined,
      categoryId: selectedCategoryId || undefined,
      status: selectedStatus || undefined,
      limit: 12,
    });

  const { data: branches = [] } = useQuery<BranchItem[]>({
    queryKey: ["branches", "list"],
    queryFn: async () => {
      const res = await axiosInstance.get("/branches");
      return res.data?.data ?? res.data ?? [];
    },
  });

  const { mutate: saveBranchPricing, isPending: isSavingPricing } =
    useSetBranchProductPricing();

  const { mutate: submitStockTransfer, isPending: isTransferring } =
    useMutation({
      mutationFn: async (payload: {
        fromBranchId: string;
        toBranchId: string;
        productId: string;
        quantity: number;
        notes?: string;
      }) => {
        const res = await axiosInstance.post(
          "/products/stock-transfers",
          payload,
        );
        return res.data?.data;
      },
      onSuccess: () => {
        toast.success("Transfer stok antar cabang berhasil!");
        setIsTransferOpen(false);
        setTransferQty("1");
        setTransferNotes("");
        queryClient.invalidateQueries({ queryKey: ["products"] });
      },
      onError: (err: any) => {
        toast.error(
          err?.response?.data?.message || "Gagal melakukan transfer stok",
        );
      },
    });

  const products = useMemo(
    () => data?.pages.flatMap((page) => page.data) ?? [],
    [data],
  );
  const totalProducts = data?.pages[0]?.meta.total ?? 0;

  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.2 },
    );

    const currentEl = loadMoreRef.current;
    if (currentEl) observer.observe(currentEl);
    return () => {
      if (currentEl) observer.unobserve(currentEl);
    };
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const openPricingModal = (product: ProductItem) => {
    const existing = product.branchProducts?.[0] as any;
    setEditingPricingProduct(product);
    setPriceInput(existing ? String(Math.round(Number(existing.price))) : "");
    setStockInput(existing?.stock !== undefined ? String(existing.stock) : "0");
    setIsAvailableInput(existing ? existing.isAvailable : true);
  };

  const handleSavePricing = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPricingProduct) return;

    if (!priceInput) {
      toast.error("Harga jual wajib diisi");
      return;
    }

    saveBranchPricing(
      {
        branchId: "me",
        productId: editingPricingProduct.id,
        price: Number(priceInput),
        stock: Math.max(0, Number(stockInput) || 0),
        isAvailable: isAvailableInput,
      } as any,
      {
        onSuccess: () => {
          setEditingPricingProduct(null);
        },
      },
    );
  };

  const openTransferModal = (defaultProductId?: string) => {
    const firstBranchId = branches[0]?.id || "";
    const secondBranchId = branches[1]?.id || "";
    setFromBranchId(firstBranchId);
    setToBranchId(secondBranchId);
    setTransferProductId(defaultProductId || products[0]?.id || "");
    setTransferQty("1");
    setTransferNotes("");
    setIsTransferOpen(true);
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromBranchId || !toBranchId || !transferProductId) {
      toast.error("Pilih cabang asal, cabang tujuan, dan produk");
      return;
    }
    if (fromBranchId === toBranchId) {
      toast.error("Cabang asal dan tujuan tidak boleh sama");
      return;
    }
    const qty = Number(transferQty);
    if (!qty || qty < 1) {
      toast.error("Jumlah transfer minimal 1");
      return;
    }

    submitStockTransfer({
      fromBranchId,
      toBranchId,
      productId: transferProductId,
      quantity: qty,
      ...(transferNotes.trim() ? { notes: transferNotes.trim() } : {}),
    });
  };

  const handleDownloadBarcode = (product: ProductItem) => {
    if (!product.barcode) {
      toast.error("Produk ini belum memiliki kode barcode");
      return;
    }
    downloadProductBarcodePng({
      productName: product.name,
      sku: product.sku,
      barcode: product.barcode,
    });
    toast.success(`Barcode ${product.sku} diunduh`);
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/80 rounded-2xl p-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 text-neutral-900 text-xs font-semibold">
            <Package className="w-3.5 h-3.5" />
            <span>Total {totalProducts} Produk Katalog</span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-neutral-900 tracking-tight pt-1">
            Harga, Stok &amp; Transfer Cabang
          </h1>
          <p className="text-xs text-slate-500">
            Atur harga jual, stok cabang, transfer stok antar cabang, dan unduh
            label barcode produk.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openTransferModal()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#222222] hover:bg-black rounded-xl transition-colors shrink-0 cursor-pointer"
        >
          <ArrowLeftRight className="w-4 h-4" />
          <span>Transfer Stok</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200/70">
            {(
              [
                { id: "", label: "Semua" },
                { id: "ACTIVE", label: "Active" },
                { id: "INACTIVE", label: "Inactive" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedStatus(tab.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  selectedStatus === tab.id
                    ? "bg-[#222222] text-white"
                    : "text-slate-500 hover:text-neutral-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={selectedCategoryId}
            onChange={(e) => setSelectedCategoryId(e.target.value)}
            className="px-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:border-neutral-900 cursor-pointer"
          >
            <option value="">Semua Kategori</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="relative flex-1 md:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari nama, SKU, atau barcode..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div
              key={n}
              className="h-64 rounded-2xl bg-white border border-slate-200/80 animate-pulse"
            />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center">
          <p className="text-sm font-semibold text-neutral-900">
            Produk tidak ditemukan
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Hubungi Admin untuk menambahkan produk master baru ke organisasi.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {products.map((product) => {
              const branchConfig = product.branchProducts?.[0] as any;
              const isMasterInactive = product.status === "INACTIVE";
              const currentStock = branchConfig?.stock ?? 0;

              return (
                <div
                  key={product.id}
                  className="bg-white border border-slate-200/80 rounded-2xl p-3 flex flex-col justify-between gap-3 hover:border-neutral-300 hover:shadow-xs transition-all"
                >
                  <div>
                    <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-slate-100 mb-3">
                      {product.image ? (
                        <img
                          src={product.image}
                          alt={product.name}
                          className={`w-full h-full object-cover ${
                            isMasterInactive || !branchConfig?.isAvailable
                              ? "grayscale opacity-75"
                              : ""
                          }`}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-300">
                          <Package className="w-10 h-10" />
                        </div>
                      )}

                      <span
                        className={`absolute top-2 right-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-white/95 shadow-2xs ${
                          isMasterInactive
                            ? "text-slate-500"
                            : branchConfig?.isAvailable && currentStock > 0
                              ? "text-emerald-700"
                              : "text-amber-700"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isMasterInactive
                              ? "bg-slate-400"
                              : branchConfig?.isAvailable && currentStock > 0
                                ? "bg-emerald-500"
                                : "bg-amber-500"
                          }`}
                        />
                        {isMasterInactive
                          ? "Nonaktif Pusat"
                          : branchConfig?.isAvailable && currentStock > 0
                            ? "Tersedia"
                            : "Stok Habis / Belum Diatur"}
                      </span>
                    </div>

                    <div className="px-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1 truncate">
                          <Tag className="w-3 h-3 shrink-0" />
                          {product.category?.name || "Tanpa Kategori"}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono shrink-0">
                          <Barcode className="w-3 h-3" />
                          {product.sku}
                        </span>
                      </div>

                      <h3 className="text-sm font-bold text-neutral-900 line-clamp-2 leading-snug">
                        {product.name}
                      </h3>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <p
                          className={`text-xs font-bold ${
                            branchConfig ? "text-neutral-900" : "text-rose-500"
                          }`}
                        >
                          {branchConfig
                            ? formatRupiah(Number(branchConfig.price))
                            : "Harga belum diatur"}
                        </p>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                          <Boxes className="w-3 h-3" />
                          Stok: {currentStock}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      disabled={isMasterInactive}
                      onClick={() => openPricingModal(product)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white bg-[#222222] hover:bg-black transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Harga &amp; Stok</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openTransferModal(product.id)}
                      className="p-2 rounded-xl text-neutral-700 bg-neutral-100 hover:bg-neutral-200 transition-colors cursor-pointer"
                      title="Transfer stok produk antar cabang"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDownloadBarcode(product)}
                      className="p-2 rounded-xl text-neutral-700 bg-neutral-100 hover:bg-neutral-200 transition-colors cursor-pointer"
                      title={`Download Barcode (${product.barcode || product.sku})`}
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div
            ref={loadMoreRef}
            className="flex items-center justify-center py-6"
          >
            {isFetchingNextPage ? (
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-neutral-900" />
                <span>Memuat produk lainnya...</span>
              </div>
            ) : hasNextPage ? (
              <button
                type="button"
                onClick={() => fetchNextPage()}
                className="px-4 py-2 text-xs font-semibold text-neutral-800 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer"
              >
                Muat Lebih Banyak
              </button>
            ) : (
              <span className="text-[11px] text-slate-400">
                Semua produk telah ditampilkan
              </span>
            )}
          </div>
        </>
      )}

      {/* Modal Atur Harga & Stok Cabang */}
      <BaseModal
        isOpen={Boolean(editingPricingProduct)}
        onClose={() => {
          if (!isSavingPricing) setEditingPricingProduct(null);
        }}
        title="Atur Harga & Stok Cabang"
      >
        <form onSubmit={handleSavePricing} className="space-y-4">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
            <p className="text-xs font-bold text-neutral-900">
              {editingPricingProduct?.name}
            </p>
            <p className="text-[11px] font-mono text-slate-500 mt-0.5">
              SKU: {editingPricingProduct?.sku}
              {editingPricingProduct?.barcode
                ? ` • Barcode: ${editingPricingProduct.barcode}`
                : ""}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block mb-1.5 text-xs font-semibold text-slate-700">
                Harga Jual <span className="text-rose-500">*</span>
              </label>
              <CurrencyInput
                value={priceInput}
                onChange={setPriceInput}
                placeholder="25.000"
                required
              />
            </div>

            <div>
              <label className="block mb-1.5 text-xs font-semibold text-slate-700">
                Stok Cabang <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={0}
                value={stockInput}
                onChange={(e) => setStockInput(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900"
              />
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200/80">
            <div>
              <p className="text-xs font-semibold text-neutral-900">
                Status Ketersediaan Kasir
              </p>
              <p className="text-[11px] text-slate-500">
                Aktifkan agar produk muncul &amp; bisa dibeli di kasir cabang
                ini.
              </p>
            </div>
            <input
              type="checkbox"
              checked={isAvailableInput}
              onChange={(e) => setIsAvailableInput(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-neutral-900 focus:ring-0 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={isSavingPricing}
              onClick={() => setEditingPricingProduct(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSavingPricing}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#222222] hover:bg-black rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSavingPricing ? "Menyimpan..." : "Simpan"}</span>
            </button>
          </div>
        </form>
      </BaseModal>

      {/* Modal Stock Transfer Antar Cabang */}
      <BaseModal
        isOpen={isTransferOpen}
        onClose={() => {
          if (!isTransferring) setIsTransferOpen(false);
        }}
        title="Transfer Stok Antar Cabang"
      >
        <form onSubmit={handleTransferSubmit} className="space-y-4">
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-slate-700">
              Produk <span className="text-rose-500">*</span>
            </label>
            <select
              value={transferProductId}
              onChange={(e) => setTransferProductId(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:border-neutral-900"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block mb-1.5 text-xs font-semibold text-slate-700">
                Dari Cabang <span className="text-rose-500">*</span>
              </label>
              <select
                value={fromBranchId}
                onChange={(e) => setFromBranchId(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:border-neutral-900"
              >
                <option value="">Pilih cabang asal</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block mb-1.5 text-xs font-semibold text-slate-700">
                Ke Cabang <span className="text-rose-500">*</span>
              </label>
              <select
                value={toBranchId}
                onChange={(e) => setToBranchId(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:border-neutral-900"
              >
                <option value="">Pilih cabang tujuan</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-slate-700">
              Jumlah Stok Ditransfer <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              min={1}
              value={transferQty}
              onChange={(e) => setTransferQty(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900"
            />
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-slate-700">
              Catatan (Opsional)
            </label>
            <input
              type="text"
              value={transferNotes}
              onChange={(e) => setTransferNotes(e.target.value)}
              placeholder="Contoh: Kirim stok kue pagi"
              className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={isTransferring}
              onClick={() => setIsTransferOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isTransferring}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#222222] hover:bg-black rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{isTransferring ? "Memproses..." : "Kirim Stok"}</span>
            </button>
          </div>
        </form>
      </BaseModal>
    </div>
  );
}
