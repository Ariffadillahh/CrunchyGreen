"use client";

import React, { useState, useMemo, useEffect } from "react";
import { ShoppingBag, ChevronUp } from "lucide-react";
import toast from "react-hot-toast";
import { UserState } from "@/types/navigationTypes";
import { useInfiniteProducts } from "@/hooks/useProducts";
import { useCategories } from "@/hooks/useCategories";
import { useCreateTransaction, usePosOptions } from "@/hooks/useTransactions";
import { CartItem, PosProduct, formatRupiah } from "@/types/posTypes";
import { CreateTransactionPayload } from "@/types/transactionTypes";
import { ProductItem } from "@/types/productTypes";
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
  const [user, setUser] = useState<UserState | null>(null);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("");

  useEffect(() => {
    const stored = getStoredUser();
    setUser(stored);
    const branchId =
      stored?.branches?.[0]?.branch?.id ||
      stored?.branchMemberships?.[0]?.branch?.id ||
      "";
    if (branchId) {
      setSelectedBranchId(branchId);
    }
  }, []);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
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
    return (
      cart.find((item) => item.product.id === productId)?.quantity ?? 0
    );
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
    } catch {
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
    <div className="flex flex-col md:flex-row gap-4 lg:gap-5 w-full h-[calc(100vh-6.5rem)] min-h-[540px]">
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

      <div className="md:hidden fixed bottom-5 right-5 z-30">
        <button
          type="button"
          onClick={() => setIsMobileDrawerOpen(true)}
          className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#222222] text-white shadow-xl hover:bg-black transition-all cursor-pointer"
        >
          <div className="relative flex items-center justify-center">
            <ShoppingBag className="w-4 h-4" />
            {totalCartItems > 0 && (
              <span className="absolute -top-2 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-white text-neutral-900 text-[10px] font-extrabold flex items-center justify-center">
                {totalCartItems}
              </span>
            )}
          </div>
          <span className="text-xs font-bold pl-1">Order Summary</span>
          <span className="text-xs font-semibold text-neutral-300 border-l border-white/20 pl-3">
            {formatRupiah(estimatedTotal)}
          </span>
          <ChevronUp className="w-4 h-4 text-neutral-400" />
        </button>
      </div>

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
