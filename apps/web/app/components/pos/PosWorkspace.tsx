"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  ShoppingBag,
  ChevronLeft,
  PackageX,
  AlertTriangle,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { UserState } from "@/types/navigationTypes";
import { useInfiniteProducts } from "@/hooks/useProducts";
import { useCategories } from "@/hooks/useCategories";
import { useCreateTransaction, usePosOptions } from "@/hooks/useTransactions";
import { CartItem, PosProduct, formatRupiah } from "@/types/posTypes";
import { CreateTransactionPayload } from "@/types/transactionTypes";
import { ProductItem } from "@/types/productTypes";
import { useMqtt } from "@/providers/MqttProvider";
import { StockUpdatedPayload } from "@/types/mqttTypes";
import ProductCatalog, { PosCategoryTab } from "./ProductCatalog";
import OrderSummaryPanel from "./OrderSummaryPanel";
import OrderSummaryDrawer from "./OrderSummaryDrawer";
import PaymentConfirmationModal from "./PaymentConfirmationModal";
import ReceiptModal from "./ReceiptModal";

interface BranchProductWithStock {
  id: string;
  branchId: string;
  price: number | string;
  stock?: number;
  isAvailable: boolean;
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

export default function PosWorkspace() {
  const { subscribe } = useMqtt();
  const recentlyCheckedOutIdsRef = useRef<Set<string>>(new Set());

  const [user, setUser] = useState<UserState | null>(null);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("");

  useEffect(() => {
    const timer = setTimeout(() => {
      const stored = getStoredUser();
      if (!stored) return;

      setUser(stored);
      const branchId =
        stored.branches?.[0]?.branch?.id ||
        stored.branchMemberships?.[0]?.branch?.id ||
        "";
      if (branchId) {
        setSelectedBranchId(branchId);
      }
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const cartRef = useRef<CartItem[]>([]);

  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [receiptTransactionId, setReceiptTransactionId] = useState<
    string | null
  >(null);

  const orgRole =
    user?.organizations?.[0]?.role || user?.organizationMemberships?.[0]?.role;
  const branchRole =
    user?.branches?.[0]?.role || user?.branchMemberships?.[0]?.role;
  const isOrgLevel = orgRole === "OWNER" || orgRole === "ADMIN";

  const {
    data: posOptions,
    refetch: refetchPosOptions,
    isRefetching: isRefetchingOptions,
  } = usePosOptions();

  const branches = useMemo(
    () => posOptions?.branches ?? [],
    [posOptions?.branches],
  );
  const channels = useMemo(
    () => posOptions?.channels ?? [],
    [posOptions?.channels],
  );
  const discounts = useMemo(
    () => posOptions?.discounts ?? [],
    [posOptions?.discounts],
  );
  const taxes = useMemo(() => posOptions?.taxes ?? [], [posOptions?.taxes]);

  const effectiveBranchId = useMemo(() => {
    if (selectedBranchId) return selectedBranchId;
    return branches[0]?.id ?? "";
  }, [selectedBranchId, branches]);

  const activeBranchName = useMemo(() => {
    const matched = branches.find((b) => b.id === effectiveBranchId);
    if (matched) return matched.name;
    const userBranch =
      user?.branches?.[0]?.branch || user?.branchMemberships?.[0]?.branch;
    return userBranch?.name || "Cabang Aktif";
  }, [branches, effectiveBranchId, user]);

  const { data: categoriesData = [], refetch: refetchCategories } =
    useCategories();

  const {
    data: productsPages,
    isLoading: isLoadingProducts,
    isRefetching: isRefetchingProducts,
    refetch: refetchProducts,
  } = useInfiniteProducts({
    branchId: effectiveBranchId || undefined,
    status: "ACTIVE",
    limit: 100,
  });

  const createTransactionMutation = useCreateTransaction();

  useEffect(() => {
    if (!effectiveBranchId) return;

    const topic = `branches/${effectiveBranchId}/stock`;

    return subscribe(topic, (_, rawPayload) => {
      const payload = rawPayload as StockUpdatedPayload;
      if (payload.event !== "STOCK_UPDATED") return;

      void refetchProducts();

      if (recentlyCheckedOutIdsRef.current.has(payload.productId)) {
        return;
      }

      const targetItem = cartRef.current.find(
        (item) => item.product.id === payload.productId,
      );
      if (!targetItem) return;

      // Kasus A: Produk habis dibeli kasir lain
      if (payload.currentStock <= 0) {
        toast.custom(
          (t) => (
            <div
              className={`${
                t.visible ? "animate-enter" : "animate-leave"
              } max-w-sm w-full bg-white border border-slate-200/90 shadow-lg rounded-2xl pointer-events-auto flex items-start gap-3 p-3.5`}
            >
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-rose-50 text-rose-600 border border-rose-200/70">
                <PackageX className="w-4 h-4" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-bold text-neutral-900 truncate">
                    Stok Habis
                  </p>
                  <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-md shrink-0 bg-rose-100 text-rose-700">
                    Dihapus
                  </span>
                </div>

                <p className="text-[11px] font-medium text-neutral-800 truncate mt-0.5">
                  {targetItem.product.name}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                  Baru saja dibeli kasir lain dan dihapus dari keranjang.
                </p>
              </div>

              <button
                type="button"
                onClick={() => toast.dismiss(t.id)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-neutral-900 transition-colors cursor-pointer shrink-0"
                aria-label="Tutup notifikasi"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ),
          {
            id: `stock-out-${payload.productId}`,
            duration: 5000,
          },
        );

        setCart((prevCart) =>
          prevCart.filter((item) => item.product.id !== payload.productId),
        );
        return;
      }

      // Kasus B: Stok berkurang & qty di keranjang melebihi sisa stok
      if (targetItem.quantity > payload.currentStock) {
        toast.custom(
          (t) => (
            <div
              className={`${
                t.visible ? "animate-enter" : "animate-leave"
              } max-w-sm w-full bg-white border border-slate-200/90 shadow-lg rounded-2xl pointer-events-auto flex items-start gap-3 p-3.5`}
            >
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-amber-50 text-amber-600 border border-amber-200/70">
                <AlertTriangle className="w-4 h-4" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-bold text-neutral-900 truncate">
                    Stok Berubah
                  </p>
                  <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-md shrink-0 bg-amber-100 text-amber-700">
                    Sisa {payload.currentStock}
                  </span>
                </div>

                <p className="text-[11px] font-medium text-neutral-800 truncate mt-0.5">
                  {targetItem.product.name}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                  Jumlah di keranjang otomatis disesuaikan menjadi{" "}
                  <span className="font-semibold text-neutral-900">
                    {payload.currentStock}
                  </span>
                  .
                </p>
              </div>

              <button
                type="button"
                onClick={() => toast.dismiss(t.id)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-neutral-900 transition-colors cursor-pointer shrink-0"
                aria-label="Tutup notifikasi"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ),
          {
            id: `stock-clamp-${payload.productId}`,
            duration: 5000,
          },
        );

        setCart((prevCart) =>
          prevCart.map((item) =>
            item.product.id === payload.productId
              ? {
                  ...item,
                  quantity: payload.currentStock,
                  product: { ...item.product, stock: payload.currentStock },
                }
              : item,
          ),
        );
        return;
      }

      // Kasus C: Stok berkurang tapi masih cukup -> update angka stok di cart
      setCart((prevCart) =>
        prevCart.map((item) =>
          item.product.id === payload.productId
            ? {
                ...item,
                product: { ...item.product, stock: payload.currentStock },
              }
            : item,
        ),
      );
    });
  }, [effectiveBranchId, subscribe, refetchProducts]);

  const catalogProducts = useMemo<PosProduct[]>(() => {
    const rawList: ProductItem[] =
      productsPages?.pages.flatMap((page) => page.data) ?? [];

    return rawList
      .map((item) => {
        const branchList = (item.branchProducts ??
          []) as BranchProductWithStock[];
        const matchedBranch =
          branchList.find((bp) => bp.branchId === effectiveBranchId) ??
          branchList[0];

        if (!matchedBranch) return null;

        return {
          id: item.id,
          name: item.name,
          sku: item.sku,
          barcode: item.barcode,
          categoryId: item.categoryId,
          categoryName: item.category?.name || "Lainnya",
          price: Number(matchedBranch.price ?? 0),
          stock: Number(matchedBranch.stock ?? 0),
          isAvailable: Boolean(matchedBranch.isAvailable),
          image: item.image,
        };
      })
      .filter((p): p is PosProduct => p !== null);
  }, [productsPages, effectiveBranchId]);

  const categoryTabs = useMemo<PosCategoryTab[]>(() => {
    return [
      { id: "ALL", name: "Semua" },
      ...categoriesData.map((cat) => ({ id: cat.id, name: cat.name })),
    ];
  }, [categoriesData]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: catalogProducts.length };
    for (const product of catalogProducts) {
      if (product.categoryId) {
        counts[product.categoryId] = (counts[product.categoryId] || 0) + 1;
      }
    }
    return counts;
  }, [catalogProducts]);

  const filteredProducts = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    return catalogProducts.filter((product) => {
      const matchCategory =
        selectedCategoryId === "ALL" ||
        product.categoryId === selectedCategoryId;
      const matchSearch =
        !keyword ||
        product.name.toLowerCase().includes(keyword) ||
        product.sku.toLowerCase().includes(keyword) ||
        (product.barcode && product.barcode.toLowerCase().includes(keyword));
      return matchCategory && matchSearch;
    });
  }, [catalogProducts, selectedCategoryId, searchQuery]);

  const getProductQtyInCart = (productId: string) => {
    return cart.find((item) => item.product.id === productId)?.quantity ?? 0;
  };

  const handleSelectBranch = (nextBranchId: string) => {
    setSelectedBranchId(nextBranchId);
    setCart([]);
  };

  const handleAddToCart = (product: PosProduct) => {
    if (!product.isAvailable || product.stock <= 0) return;

    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.product.id === product.id,
      );
      if (existingIndex > -1) {
        const currentQty = prev[existingIndex].quantity;
        if (currentQty >= product.stock) {
          toast.error(`Stok "${product.name}" hanya tersedia ${product.stock}`);
          return prev;
        }
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          product,
          quantity: currentQty + 1,
        };
        return updated;
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const handleUpdateQuantity = (productId: string, nextQuantity: number) => {
    if (nextQuantity <= 0) {
      setCart((prev) => prev.filter((item) => item.product.id !== productId));
      return;
    }

    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id !== productId) return item;
        const clamped = Math.min(nextQuantity, item.product.stock);
        return { ...item, quantity: clamped };
      }),
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleRefresh = async () => {
    await Promise.all([
      refetchProducts(),
      refetchCategories(),
      refetchPosOptions(),
    ]);
    toast.success("Katalog produk diperbarui");
  };

  const subtotal = useMemo(
    () =>
      cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cart],
  );

  const defaultTax = taxes[0] ?? null;
  const estimatedTax = defaultTax
    ? Math.round((subtotal * defaultTax.rate) / 100)
    : 0;
  const estimatedTotal = subtotal + estimatedTax;
  const totalCartItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );

  const handleConfirmPayment = async (
    paymentPayload: Omit<CreateTransactionPayload, "branchId" | "items">,
  ) => {
    if (cart.length === 0) return;

    const checkedOutIds = cart.map((item) => item.product.id);
    checkedOutIds.forEach((id) => recentlyCheckedOutIdsRef.current.add(id));

    try {
      const created = await createTransactionMutation.mutateAsync({
        branchId: effectiveBranchId || undefined,
        items: cart.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
        })),
        ...paymentPayload,
      });

      setCart([]);
      setIsPaymentModalOpen(false);
      setIsMobileDrawerOpen(false);
      setReceiptTransactionId(created.id);

      setTimeout(() => {
        checkedOutIds.forEach((id) =>
          recentlyCheckedOutIdsRef.current.delete(id),
        );
      }, 5000);
    } catch {
      checkedOutIds.forEach((id) =>
        recentlyCheckedOutIdsRef.current.delete(id),
      );
      void refetchProducts();
      return;
    }
  };

  const summaryProps = {
    branchName: activeBranchName,
    cart,
    subtotal,
    defaultTaxRate: defaultTax?.rate ?? 0,
    defaultTaxName: defaultTax?.name ?? null,
    estimatedTax,
    estimatedTotal,
    onUpdateQuantity: handleUpdateQuantity,
    onRemoveItem: handleRemoveCartItem,
    onClearCart: () => setCart([]),
    onProceedToPayment: () => {
      setIsMobileDrawerOpen(false);
      setIsPaymentModalOpen(true);
    },
  };

  return (
    <div className="flex flex-col md:flex-row gap-4 lg:gap-5 w-full h-[calc(100vh-6.5rem)] min-h-[540px] mb-12 md:mb-0">
      <ProductCatalog
        products={filteredProducts}
        isLoading={isLoadingProducts}
        categories={categoryTabs}
        selectedCategoryId={selectedCategoryId}
        onSelectCategory={setSelectedCategoryId}
        categoryCounts={categoryCounts}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        isRefreshing={isRefetchingProducts || isRefetchingOptions}
        onRefresh={handleRefresh}
        isOrgLevel={isOrgLevel}
        branches={branches}
        selectedBranchId={effectiveBranchId}
        onSelectBranch={handleSelectBranch}
        activeBranchName={activeBranchName}
        roleLabel={orgRole || branchRole || "STAFF"}
        getProductQtyInCart={getProductQtyInCart}
        onAddToCart={handleAddToCart}
      />

      <div className="hidden md:block w-72 lg:w-80 xl:w-96 shrink-0 h-full">
        <OrderSummaryPanel {...summaryProps} />
      </div>

      {!isMobileDrawerOpen && (
        <button
          type="button"
          onClick={() => setIsMobileDrawerOpen(true)}
          title="Buka Ringkasan Pesanan"
          aria-label="Buka Ringkasan Pesanan"
          className="group md:hidden fixed right-0 bottom-24 -translate-y-1/2 z-40 flex items-center gap-2 pl-2.5 pr-2 py-2.5 rounded-l-2xl bg-[#222222]/95 hover:bg-[#222222] text-white border border-r-0 border-white/10 shadow-lg transition-all duration-200 hover:pr-3 active:scale-95 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5 text-neutral-400 group-hover:text-white transition-transform duration-200 group-hover:-translate-x-0.5 shrink-0" />

          <div className="relative flex items-center justify-center shrink-0">
            <ShoppingBag className="w-4 h-4 text-white" />
            {totalCartItems > 0 && (
              <span className="absolute -top-2 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-emerald-400 text-neutral-950 text-[9px] font-extrabold flex items-center justify-center">
                {totalCartItems}
              </span>
            )}
          </div>

          {totalCartItems > 0 && (
            <div className="flex flex-col text-left pl-1 border-l border-white/15 leading-tight">
              <span className="text-[9px] font-medium text-neutral-400">
                Total
              </span>
              <span className="text-[11px] font-bold text-white whitespace-nowrap">
                {formatRupiah(estimatedTotal)}
              </span>
            </div>
          )}
        </button>
      )}

      <OrderSummaryDrawer
        isOpen={isMobileDrawerOpen}
        onClose={() => setIsMobileDrawerOpen(false)}
        {...summaryProps}
      />

      {isPaymentModalOpen && (
        <PaymentConfirmationModal
          isOpen={isPaymentModalOpen}
          onClose={() => setIsPaymentModalOpen(false)}
          subtotal={subtotal}
          channels={channels}
          discounts={discounts}
          taxes={taxes}
          isSubmitting={createTransactionMutation.isPending}
          onConfirm={handleConfirmPayment}
        />
      )}

      <ReceiptModal
        transactionId={receiptTransactionId}
        onClose={() => setReceiptTransactionId(null)}
      />
    </div>
  );
}
