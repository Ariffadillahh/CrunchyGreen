"use client";

import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useSyncExternalStore,
  Suspense,
} from "react";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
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
  SlidersHorizontal,
  Save,
  Boxes,
  Store,
  Download,
  UserCheck,
} from "lucide-react";
import {
  useInfiniteProducts,
  useUpdateProductStatus,
  useDeleteProduct,
  useSetBranchProductPricing,
} from "@/hooks/useProducts";
import { useCategories } from "@/hooks/useCategories";
import { useBranches } from "@/hooks/useBranches";
import {
  useStockTransfers,
  useCreateStockTransfer,
} from "@/hooks/useStockTransfers";
import { ProductItem, ProductStatus } from "@/types/productTypes";
import { UserState } from "@/types/navigationTypes";
import { BaseModal } from "@/app/components/ui/BaseModal";
import HoldButton from "@/app/components/ui/HoldButton";
import CurrencyInput from "@/app/components/ui/CurrencyInput";
import { downloadProductBarcodePng } from "@/lib/downloadBarcode";

type ProductTabType = "CATALOG" | "BRANCH_PRICING" | "TRANSFERS";

interface OrgMembershipItem {
  organizationId?: string;
  id?: string;
  role?: string;
  organization?: {
    id?: string;
    name?: string;
  };
}

interface TransferWithCreator {
  createdBy?: {
    id: string;
    name: string;
    email: string;
    organizationMemberships?: { role: string }[];
    branchMemberships?: { role: string }[];
  } | null;
}

const emptySubscribe = () => () => {};
let cachedUserRaw: string | null = null;
let cachedUserSnapshot: UserState | null = null;

function getStoredUserSnapshot(): UserState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("user") || sessionStorage.getItem("user");
    if (raw === cachedUserRaw) return cachedUserSnapshot;
    cachedUserRaw = raw;
    cachedUserSnapshot = raw ? (JSON.parse(raw) as UserState) : null;
    return cachedUserSnapshot;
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

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount);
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

function parseTabParam(raw: string | null): ProductTabType {
  if (raw === "branch-pricing") return "BRANCH_PRICING";
  if (raw === "transfers") return "TRANSFERS";
  return "CATALOG";
}

function tabToQueryParam(tab: ProductTabType): string {
  if (tab === "BRANCH_PRICING") return "branch-pricing";
  if (tab === "TRANSFERS") return "transfers";
  return "catalog";
}

function getTransferCreatorInfo(transfer: TransferWithCreator) {
  if (!transfer.createdBy) return null;

  const orgRole = transfer.createdBy.organizationMemberships?.[0]?.role;
  const branchRole = transfer.createdBy.branchMemberships?.[0]?.role;

  const roleLabel =
    orgRole === "OWNER"
      ? "Owner"
      : orgRole === "ADMIN"
        ? "Admin"
        : branchRole === "BRANCH_MANAGER"
          ? "Manager"
          : branchRole === "CASHIER"
            ? "Cashier"
            : "Staf";

  const isOrgLevel = orgRole === "OWNER" || orgRole === "ADMIN";

  return {
    name: transfer.createdBy.name,
    roleLabel,
    isOrgLevel,
  };
}

function AdminProductsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const activeTab = useMemo(
    () => parseTabParam(searchParams.get("tab")),
    [searchParams],
  );

  const currentUser = useSyncExternalStore(
    emptySubscribe,
    getStoredUserSnapshot,
    () => null,
  );
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const [selectedBranchId, setSelectedBranchId] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<ProductStatus | "">("");
  const [selectedTransferBranchId, setSelectedTransferBranchId] = useState("");

  // Modal Delete Master Produk
  const [deletingProduct, setDeletingProduct] = useState<ProductItem | null>(
    null,
  );

  // Modal Atur Harga & Stok Cabang
  const [editingPricingProduct, setEditingPricingProduct] =
    useState<ProductItem | null>(null);
  const [priceInput, setPriceInput] = useState("");
  const [stockInput, setStockInput] = useState("0");
  const [isAvailableInput, setIsAvailableInput] = useState(true);

  // Modal Transfer Stok Antar Cabang
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [fromBranchId, setFromBranchId] = useState("");
  const [toBranchId, setToBranchId] = useState("");
  const [transferProductId, setTransferProductId] = useState("");
  const [transferQty, setTransferQty] = useState("1");
  const [transferNotes, setTransferNotes] = useState("");

  const organizationId = useMemo(
    () => extractOrganizationId(currentUser),
    [currentUser],
  );

  const handleTabChange = (nextTab: ProductTabType) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tabToQueryParam(nextTab));
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    setSearchInput("");
    setDebouncedSearch("");
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data: categories = [] } = useCategories();
  const { data: branches = [], isLoading: isLoadingBranches } =
    useBranches(true);

  const resolvedAdminBranchId = useMemo(() => {
    if (branches.length === 0) return "";
    const exists = branches.some((b) => b.id === selectedBranchId);
    return exists ? selectedBranchId : branches[0].id;
  }, [branches, selectedBranchId]);

  const {
    data,
    isLoading,
    isFetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useInfiniteProducts({
    branchId:
      activeTab === "BRANCH_PRICING"
        ? resolvedAdminBranchId || undefined
        : undefined,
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
  const { mutate: saveBranchPricing, isPending: isSavingPricing } =
    useSetBranchProductPricing();
  const { mutate: submitStockTransfer, isPending: isTransferring } =
    useCreateStockTransfer();

  const products = useMemo(
    () => data?.pages.flatMap((page) => page.data) ?? [],
    [data],
  );
  const totalProducts = data?.pages[0]?.meta.total ?? 0;

  const isLoadingCatalogOrBranch =
    !isHydrated ||
    isLoading ||
    (activeTab === "BRANCH_PRICING" &&
      (isLoadingBranches || (isFetching && !isFetchingNextPage)));

  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (activeTab === "TRANSFERS") return;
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

  const openPricingModal = (product: ProductItem) => {
    const existing =
      product.branchProducts?.find(
        (bp) => bp.branchId === resolvedAdminBranchId,
      ) ?? product.branchProducts?.[0];
    setEditingPricingProduct(product);
    setPriceInput(existing ? String(Math.round(Number(existing.price))) : "");
    setStockInput(existing?.stock !== undefined ? String(existing.stock) : "0");
    setIsAvailableInput(existing ? existing.isAvailable : true);
  };

  const handleSavePricing = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPricingProduct) return;

    if (!resolvedAdminBranchId) {
      toast.error("Cabang belum dipilih");
      return;
    }

    if (!priceInput) {
      toast.error("Harga jual wajib diisi");
      return;
    }

    saveBranchPricing(
      {
        branchId: resolvedAdminBranchId,
        productId: editingPricingProduct.id,
        price: Number(priceInput),
        stock: Math.max(0, Number(stockInput) || 0),
        isAvailable: isAvailableInput,
      },
      {
        onSuccess: () => {
          setEditingPricingProduct(null);
        },
      },
    );
  };

  const openTransferModal = (defaultProductId?: string) => {
    const sourceId = resolvedAdminBranchId || branches[0]?.id || "";
    const targetId = branches.find((b) => b.id !== sourceId)?.id || "";
    setFromBranchId(sourceId);
    setToBranchId(targetId);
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

    submitStockTransfer(
      {
        fromBranchId,
        toBranchId,
        productId: transferProductId,
        quantity: qty,
        ...(transferNotes.trim() ? { notes: transferNotes.trim() } : {}),
      },
      {
        onSuccess: () => {
          setIsTransferOpen(false);
          setTransferQty("1");
          setTransferNotes("");
        },
      },
    );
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
    <div
      data-organization-id={organizationId ?? ""}
      className="space-y-6 pb-10"
    >
      {/* Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/80 rounded-2xl p-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {activeTab === "BRANCH_PRICING" && (
              <>
                {isLoadingBranches ? (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-neutral-100 animate-pulse">
                    <div className="w-3.5 h-3.5 rounded bg-neutral-300" />
                    <div className="w-28 h-3 rounded bg-neutral-300" />
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 text-neutral-900 text-xs font-semibold">
                    <Store className="w-3.5 h-3.5" />
                    <select
                      value={resolvedAdminBranchId}
                      onChange={(e) => setSelectedBranchId(e.target.value)}
                      disabled={branches.length === 0}
                      className="bg-transparent font-semibold text-neutral-900 focus:outline-none cursor-pointer disabled:cursor-not-allowed"
                    >
                      {branches.length === 0 ? (
                        <option value="">Belum ada cabang</option>
                      ) : (
                        branches.map((branch) => (
                          <option key={branch.id} value={branch.id}>
                            {branch.name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                )}
              </>
            )}

            {activeTab !== "TRANSFERS" ? (
              isLoadingCatalogOrBranch ? (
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
          </div>

          <h1 className="text-lg sm:text-xl font-bold text-neutral-900 tracking-tight pt-1">
            {activeTab === "CATALOG"
              ? "Katalog Produk"
              : activeTab === "BRANCH_PRICING"
                ? "Harga & Stok Cabang"
                : "Riwayat Transfer Stok"}
          </h1>
          <p className="text-xs text-slate-500">
            {activeTab === "CATALOG"
              ? "Kelola daftar menu master, SKU, kategori, serta status aktif/nonaktif produk organisasi."
              : activeTab === "BRANCH_PRICING"
                ? "Atur harga jual, stok produk per cabang, unduh barcode, serta transfer stok antar cabang."
                : "Pantau perpindahan stok produk antar cabang beserta jumlah dan catatan pengiriman."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeTab === "BRANCH_PRICING" && (
            <button
              type="button"
              onClick={() => openTransferModal()}
              disabled={!resolvedAdminBranchId}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-neutral-900 bg-neutral-100 hover:bg-neutral-200 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>Transfer Stok</span>
            </button>
          )}

          <Link
            href="/admin/products/create"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#222222] hover:bg-black rounded-xl shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Produk</span>
          </Link>
        </div>
      </div>

      {/* Mode Switcher Tabs (URL Synced) */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3 overflow-x-auto custom-scrollbar">
        <button
          type="button"
          onClick={() => handleTabChange("CATALOG")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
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
          onClick={() => handleTabChange("BRANCH_PRICING")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "BRANCH_PRICING"
              ? "bg-[#222222] text-white"
              : "bg-white border border-slate-200 text-slate-600 hover:text-neutral-900"
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Harga &amp; Stok Cabang</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange("TRANSFERS")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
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
        {activeTab !== "TRANSFERS" ? (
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
              activeTab !== "TRANSFERS"
                ? "Cari nama, SKU, atau barcode..."
                : "Cari produk, SKU, cabang, atau catatan..."
            }
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
          />
        </div>
      </div>

      {/* Content Area */}
      {activeTab === "CATALOG" ? (
        isLoadingCatalogOrBranch ? (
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

                    <button
                      type="button"
                      onClick={() => handleDownloadBarcode(product)}
                      className="p-1.5 rounded-xl text-neutral-700 bg-neutral-100 hover:bg-neutral-200 transition-colors cursor-pointer"
                      title={`Download Barcode (${product.barcode || product.sku})`}
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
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
      ) : activeTab === "BRANCH_PRICING" ? (
        isLoadingCatalogOrBranch ? (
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
              Tambahkan produk master terlebih dahulu untuk mengatur harga dan
              stok per cabang.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {products.map((product) => {
                const branchConfig =
                  product.branchProducts?.find(
                    (bp) => bp.branchId === resolvedAdminBranchId,
                  ) ?? product.branchProducts?.[0];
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
                              branchConfig
                                ? "text-neutral-900"
                                : "text-rose-500"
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
                        disabled={isMasterInactive || !resolvedAdminBranchId}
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
          {stockTransfers.map((transfer) => {
            const creator = getTransferCreatorInfo(
              transfer as unknown as TransferWithCreator,
            );

            return (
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

                    {creator && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                        <UserCheck className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>Dipindahkan oleh:</span>
                        <span className="font-semibold text-neutral-800">
                          {creator.name}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${
                            creator.isOrgLevel
                              ? "bg-[#222222] text-white"
                              : "bg-amber-50 text-amber-700 border border-amber-200/80"
                          }`}
                        >
                          {creator.roleLabel}
                        </span>
                      </div>
                    )}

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
            );
          })}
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

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 pb-10">
          <div className="h-28 rounded-2xl bg-white border border-slate-200/80 animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-64 rounded-2xl bg-white border border-slate-200/80 animate-pulse"
              />
            ))}
          </div>
        </div>
      }
    >
      <AdminProductsContent />
    </Suspense>
  );
}
