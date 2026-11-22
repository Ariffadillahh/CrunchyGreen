"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  Plus,
  Search,
  Package,
  Pencil,
  Trash2,
  Check,
  Loader2,
  Barcode,
  Tag,
  ArrowLeftRight,
  ArrowRight,
  Calendar,
  FileText,
} from "lucide-react";
import {
  useInfiniteProducts,
  useUpdateProductStatus,
  useDeleteProduct,
} from "@/hooks/useProducts";
import { useCategories } from "@/hooks/useCategories";
import { useBranches } from "@/hooks/useBranches";
import { useStockTransfers } from "@/hooks/useStockTransfers";
import { ProductItem, ProductStatus } from "@/types/productTypes";
import { UserState } from "@/types/navigationTypes";
import { BaseModal } from "@/app/components/ui/BaseModal";
import HoldButton from "@/app/components/ui/HoldButton";

interface OrgMembershipItem {
  organizationId?: string;
  id?: string;
  role?: string;
  organization?: {
    id?: string;
    name?: string;
  };
}

function getStoredUser(): UserState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("user") || sessionStorage.getItem("user");
    return raw ? (JSON.parse(raw) as UserState) : null;
  } catch {
    return null;
  }
}

function extractOrganizationId(user: UserState | null): string | undefined {
  if (!user) return undefined;
  const orgs =
    (user.organizations as OrgMembershipItem[] | undefined) ??
    (user.organizationMemberships as OrgMembershipItem[] | undefined) ??
    [];
  const first = orgs[0];
  return first?.organizationId || first?.organization?.id || first?.id;
}

function formatDateTime(dateStr: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(dateStr));
}

export default function ProductsPage() {
  const [activeTab, setActiveTab] = useState<"CATALOG" | "TRANSFERS">(
    "CATALOG",
  );
  const [currentUser, setCurrentUser] = useState<UserState | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<ProductStatus | "">("");
  const [selectedTransferBranchId, setSelectedTransferBranchId] = useState("");
  const [deletingProduct, setDeletingProduct] = useState<ProductItem | null>(
    null,
  );

  useEffect(() => {
    const syncUser = () => {
      setCurrentUser(getStoredUser());
    };

    const timer = window.setTimeout(syncUser, 0);
    window.addEventListener("storage", syncUser);
    window.addEventListener("user-state-change", syncUser);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", syncUser);
      window.removeEventListener("user-state-change", syncUser);
    };
  }, []);

  const organizationId = useMemo(
    () => extractOrganizationId(currentUser),
    [currentUser],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data: categories = [] } = useCategories();
  const { data: branches = [] } = useBranches(true);

  const { data, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage } =
    useInfiniteProducts({
      search: debouncedSearch || undefined,
      categoryId: selectedCategoryId || undefined,
      status: selectedStatus || undefined,
      limit: 12,
    });

  const {
    data: stockTransfers = [],
    isLoading: isLoadingTransfers,
    isFetching: isFetchingTransfers,
  } = useStockTransfers(
    {
      search: debouncedSearch || undefined,
      branchId: selectedTransferBranchId || undefined,
    },
    activeTab === "TRANSFERS",
  );

  const { mutate: toggleStatus, isPending: isTogglingStatus } =
    useUpdateProductStatus();
  const { mutate: deleteProduct } = useDeleteProduct();

  const products = useMemo(
    () => data?.pages.flatMap((page) => page.data) ?? [],
    [data],
  );
  const totalProducts = data?.pages[0]?.meta.total ?? 0;

  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (activeTab !== "CATALOG") return;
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
  }, [activeTab, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handleConfirmDelete = () => {
    if (!deletingProduct) return;
    const targetId = deletingProduct.id;

    deleteProduct(targetId);

    setTimeout(() => {
      setDeletingProduct(null);
    }, 350);
  };

  return (
    <div
      data-organization-id={organizationId ?? ""}
      className="space-y-6 pb-10"
    >
      {/* Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/80 rounded-2xl p-5">
        <div className="space-y-1">
          {activeTab === "CATALOG" ? (
            isLoading ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 animate-pulse">
                <div className="w-3.5 h-3.5 rounded bg-neutral-300" />
                <div className="w-28 h-3 rounded bg-neutral-300" />
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 text-neutral-900 text-xs font-semibold">
                <Package className="w-3.5 h-3.5" />
                <span>Total {totalProducts} Produk</span>
              </div>
            )
          ) : isLoadingTransfers ? (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 animate-pulse">
              <div className="w-3.5 h-3.5 rounded bg-neutral-300" />
              <div className="w-32 h-3 rounded bg-neutral-300" />
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 text-neutral-900 text-xs font-semibold">
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Total {stockTransfers.length} Riwayat Transfer</span>
            </div>
          )}

          <h1 className="text-lg sm:text-xl font-bold text-neutral-900 tracking-tight pt-1">
            {activeTab === "CATALOG"
              ? "Katalog Produk"
              : "Riwayat Transfer Stok"}
          </h1>
          <p className="text-xs text-slate-500">
            {activeTab === "CATALOG"
              ? "Kelola daftar menu, SKU, kategori, status ketersediaan, serta harga di setiap cabang."
              : "Pantau perpindahan stok produk antar cabang beserta jumlah dan catatan pengiriman."}
          </p>
        </div>

        <Link
          href="/admin/products/create"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#222222] hover:bg-black rounded-xl shadow-xs transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Produk</span>
        </Link>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab("CATALOG");
            setSearchInput("");
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "CATALOG"
              ? "bg-[#222222] text-white"
              : "bg-white border border-slate-200 text-slate-600 hover:text-neutral-900"
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          <span>Katalog Produk</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("TRANSFERS");
            setSearchInput("");
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "TRANSFERS"
              ? "bg-[#222222] text-white"
              : "bg-white border border-slate-200 text-slate-600 hover:text-neutral-900"
          }`}
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          <span>Riwayat Transfer Stok</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        {activeTab === "CATALOG" ? (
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
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedTransferBranchId}
              onChange={(e) => setSelectedTransferBranchId(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:border-neutral-900 cursor-pointer"
            >
              <option value="">Semua Cabang</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name} ({branch.code})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="relative flex-1 md:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={
              activeTab === "CATALOG"
                ? "Cari nama, SKU, atau barcode..."
                : "Cari produk, SKU, cabang, atau catatan..."
            }
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
          />
        </div>
      </div>

      {/* Content Area */}
      {activeTab === "CATALOG" ? (
        isLoading ? (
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
              Coba ubah kata kunci pencarian atau tambahkan produk baru.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {products.map((product) => (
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
                            product.status === "INACTIVE"
                              ? "grayscale opacity-70"
                              : ""
                          }`}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-300">
                          <Package className="w-10 h-10" />
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={isTogglingStatus}
                        onClick={() =>
                          toggleStatus({
                            id: product.id,
                            status:
                              product.status === "ACTIVE"
                                ? "INACTIVE"
                                : "ACTIVE",
                          })
                        }
                        title="Klik untuk ubah status Active/Inactive"
                        className={`absolute top-2 right-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-white/95 shadow-2xs cursor-pointer ${
                          product.status === "ACTIVE"
                            ? "text-emerald-700"
                            : "text-rose-600"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            product.status === "ACTIVE"
                              ? "bg-emerald-500"
                              : "bg-rose-500"
                          }`}
                        />
                        {product.status}
                      </button>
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
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/admin/products/${product.id}/edit`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-neutral-900 bg-neutral-100 hover:bg-[#222222] hover:text-white transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </Link>

                      <button
                        type="button"
                        onClick={() => setDeletingProduct(product)}
                        className="p-1.5 rounded-xl text-rose-600 bg-rose-50/80 hover:bg-rose-100 transition-colors cursor-pointer"
                        title="Hapus produk"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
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
        )
      ) : isLoadingTransfers || isFetchingTransfers ? (
        <div className="space-y-3 animate-pulse">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="h-24 rounded-2xl bg-white border border-slate-200/80"
            />
          ))}
        </div>
      ) : stockTransfers.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center">
          <p className="text-sm font-semibold text-neutral-900">
            Belum ada riwayat transfer stok
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Riwayat perpindahan stok antar cabang akan muncul di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {stockTransfers.map((transfer) => (
            <div
              key={transfer.id}
              className="bg-white border border-slate-200/80 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-neutral-300 transition-all"
            >
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                  {transfer.product.image ? (
                    <img
                      src={transfer.product.image}
                      alt={transfer.product.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Package className="w-5 h-5 text-slate-400" />
                  )}
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-neutral-900 truncate">
                      {transfer.product.name}
                    </h3>
                    <span className="px-2 py-0.5 text-[10px] font-mono font-semibold rounded-md bg-slate-100 text-slate-600">
                      {transfer.product.sku}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span className="font-semibold text-neutral-800">
                      {transfer.fromBranch.name}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-semibold text-neutral-800">
                      {transfer.toBranch.name}
                    </span>
                  </div>

                  {transfer.notes && (
                    <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <FileText className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="truncate">{transfer.notes}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100 shrink-0">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-neutral-100 text-neutral-900 text-xs font-bold">
                  <span>{transfer.quantity} pcs</span>
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                    transfer.status === "COMPLETED"
                      ? "bg-emerald-50 text-emerald-700"
                      : transfer.status === "PENDING"
                        ? "bg-amber-50 text-amber-700"
                        : "bg-rose-50 text-rose-700"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      transfer.status === "COMPLETED"
                        ? "bg-emerald-500"
                        : transfer.status === "PENDING"
                          ? "bg-amber-500"
                          : "bg-rose-500"
                    }`}
                  />
                  {transfer.status}
                </span>

                <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  {formatDateTime(transfer.createdAt)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Konfirmasi Hapus Produk */}
      <BaseModal
        isOpen={Boolean(deletingProduct)}
        onClose={() => setDeletingProduct(null)}
        title="Hapus Produk"
      >
        <div className="space-y-4">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Apakah Anda yakin ingin menghapus produk{" "}
            <strong className="text-neutral-900">
              {deletingProduct?.name}
            </strong>
            ? Tindakan ini tidak dapat dibatalkan.
          </p>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setDeletingProduct(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>

            <HoldButton
              size="sm"
              radius={12}
              holdTime={1400}
              resetAfter={0}
              backgroundColor="#222222"
              fillColor="#e11d48"
              textColor="#ffffff"
              fillTextColor="#ffffff"
              icon={<Trash2 className="w-3.5 h-3.5" />}
              doneIcon={<Check className="w-3.5 h-3.5" />}
              doneLabel="Terhapus"
              onTap={() =>
                toast("Tekan dan tahan tombol untuk menghapus produk", {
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
