"use client";

import React, { useState, useMemo, useEffect } from "react";
import { ShoppingBag, ChevronUp } from "lucide-react";
import toast from "react-hot-toast";
import { UserState } from "@/types/navigationTypes";
import {
  BranchOption,
  CartItem,
  OrderType,
  PaymentMethod,
  PosCategory,
  PosProduct,
  formatRupiah,
} from "../../../types/posTypes";
import ProductCatalog from "./ProductCatalog";
import OrderSummaryPanel from "./OrderSummaryPanel";
import OrderSummaryDrawer from "./OrderSummaryDrawer";
import EditCartItemModal from "./EditCartItemModal";
import PaymentConfirmationModal from "./PaymentConfirmationModal";

const CATEGORIES: readonly PosCategory[] = [
  "All",
  "Beverages",
  "Main Course",
  "Dessert",
  "Appetizer",
];

const SAMPLE_PRODUCTS: PosProduct[] = [
  {
    id: "p1",
    name: "Butter Chicken",
    category: "Main Course",
    price: 45000,
    isAvailable: true,
    image:
      "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "p2",
    name: "French Fries",
    category: "Appetizer",
    price: 22000,
    isAvailable: true,
    image:
      "https://images.unsplash.com/photo-1576107232684-1279f390859f?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "p3",
    name: "Roast Beef",
    category: "Main Course",
    price: 85000,
    isAvailable: true,
    image:
      "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "p4",
    name: "Chicken Ramen",
    category: "Main Course",
    price: 48000,
    isAvailable: true,
    image:
      "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "p5",
    name: "Beef Kebab",
    category: "Appetizer",
    price: 38000,
    isAvailable: false,
    image:
      "https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "p6",
    name: "Fish and Chips",
    category: "Main Course",
    price: 55000,
    isAvailable: true,
    image:
      "https://images.unsplash.com/photo-1579208575657-c595a05383b7?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "p7",
    name: "Wagyu Steak",
    category: "Main Course",
    price: 125000,
    isAvailable: true,
    image:
      "https://images.unsplash.com/photo-1546964124-0cce460f38ef?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "p8",
    name: "Matcha Iced Latte",
    category: "Beverages",
    price: 28000,
    isAvailable: true,
    image:
      "https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "p9",
    name: "Pasta Bolognese",
    category: "Main Course",
    price: 52000,
    isAvailable: true,
    image:
      "https://images.unsplash.com/photo-1622973536968-3ead9e780960?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "p10",
    name: "Vegetable Salad",
    category: "Dessert",
    price: 32000,
    isAvailable: true,
    image:
      "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "p11",
    name: "Grilled Skewers",
    category: "Appetizer",
    price: 42000,
    isAvailable: false,
    image:
      "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "p12",
    name: "Special Fried Rice",
    category: "Main Course",
    price: 39000,
    isAvailable: true,
    image:
      "https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=600&q=80",
  },
];

const DEFAULT_BRANCHES: BranchOption[] = [
  { id: "br-1", name: "Cabang Utama - Jakarta" },
  { id: "br-2", name: "Cabang Depok" },
  { id: "br-3", name: "Cabang Bekasi" },
];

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

  const [selectedCategory, setSelectedCategory] = useState<PosCategory>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [orderNumber, setOrderNumber] = useState("B12309");
  const [cart, setCart] = useState<CartItem[]>([]);

  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CartItem | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

  useEffect(() => {
    const stored = getStoredUser();
    setUser(stored);

    const userBranch =
      stored?.branches?.[0]?.branch || stored?.branchMemberships?.[0]?.branch;
    if (userBranch?.id) {
      setSelectedBranchId(userBranch.id);
    } else {
      setSelectedBranchId(DEFAULT_BRANCHES[0].id);
    }
  }, []);

  const orgRole =
    user?.organizations?.[0]?.role || user?.organizationMemberships?.[0]?.role;
  const branchRole =
    user?.branches?.[0]?.role || user?.branchMemberships?.[0]?.role;
  const isOrgLevel = orgRole === "OWNER" || orgRole === "ADMIN";

  const activeBranchName = useMemo(() => {
    const userBranch =
      user?.branches?.[0]?.branch || user?.branchMemberships?.[0]?.branch;
    if (!isOrgLevel && userBranch?.name) return userBranch.name;

    return (
      DEFAULT_BRANCHES.find((b) => b.id === selectedBranchId)?.name ||
      "Cabang Utama"
    );
  }, [isOrgLevel, selectedBranchId, user]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: SAMPLE_PRODUCTS.length };
    for (const cat of CATEGORIES) {
      if (cat !== "All") {
        counts[cat] = SAMPLE_PRODUCTS.filter((p) => p.category === cat).length;
      }
    }
    return counts;
  }, []);

  const filteredProducts = useMemo(() => {
    return SAMPLE_PRODUCTS.filter((product) => {
      const matchCategory =
        selectedCategory === "All" || product.category === selectedCategory;
      const matchSearch = product.name
        .toLowerCase()
        .includes(searchQuery.trim().toLowerCase());
      return matchCategory && matchSearch;
    });
  }, [selectedCategory, searchQuery]);

  const getProductQtyInCart = (productId: string) => {
    return cart
      .filter((item) => item.product.id === productId)
      .reduce((acc, item) => acc + item.quantity, 0);
  };

  const handleAddToCart = (product: PosProduct) => {
    if (!product.isAvailable) return;

    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          item.product.id === product.id &&
          item.size === "Medium" &&
          item.notes === "None",
      );

      if (existingIndex > -1) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + 1,
        };
        return updated;
      }

      return [
        ...prev,
        {
          product,
          quantity: 1,
          notes: "None",
          size: "Medium",
        },
      ];
    });
  };

  const handleSaveEditItem = (
    target: CartItem,
    updated: {
      size: "Small" | "Medium" | "Large";
      quantity: number;
      notes: string;
    },
  ) => {
    if (updated.quantity <= 0) {
      setCart((prev) => prev.filter((item) => item !== target));
    } else {
      setCart((prev) =>
        prev.map((item) =>
          item === target
            ? {
                ...item,
                size: updated.size,
                quantity: updated.quantity,
                notes: updated.notes,
              }
            : item,
        ),
      );
    }
    setEditingItem(null);
  };

  const handleRemoveCartItem = (target: CartItem) => {
    setCart((prev) => prev.filter((item) => item !== target));
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    setSearchQuery("");
    setSelectedCategory("All");
    setTimeout(() => {
      setIsRefreshing(false);
      toast.success("Daftar menu diperbarui");
    }, 350);
  };

  const subtotal = useMemo(
    () =>
      cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cart],
  );
  const tax = Math.round(subtotal * 0.1);
  const estimatedTotal = subtotal + tax;
  const totalCartItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );

  const handleConfirmPayment = (payload: {
    orderType: OrderType;
    tableNumber?: string;
    paymentMethod: PaymentMethod;
    discountAmount: number;
    totalPayment: number;
    cashReceived?: number;
  }) => {
    toast.success(
      `Transaksi #${orderNumber} (${payload.orderType}${
        payload.tableNumber ? ` • Meja ${payload.tableNumber}` : ""
      }) via ${payload.paymentMethod} berhasil!`,
    );

    setCart([]);
    setIsPaymentModalOpen(false);
    setIsMobileDrawerOpen(false);
    setOrderNumber(`B${Math.floor(10000 + Math.random() * 90000)}`);
  };

  const summaryProps = {
    orderNumber,
    branchName: activeBranchName,
    cart,
    subtotal,
    tax,
    estimatedTotal,
    onEditItem: (item: CartItem) => setEditingItem(item),
    onRemoveItem: handleRemoveCartItem,
    onProceedToPayment: () => {
      setIsMobileDrawerOpen(false);
      setIsPaymentModalOpen(true);
    },
  };

  return (
    <div className="flex flex-col md:flex-row gap-4 lg:gap-5 w-full h-[calc(100vh-7.5rem)] min-h-[540px]">
      {/* Katalog Produk (Kiri) */}
      <ProductCatalog
        products={filteredProducts}
        categories={CATEGORIES}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        categoryCounts={categoryCounts}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        isRefreshing={isRefreshing}
        onRefresh={handleRefresh}
        isOrgLevel={isOrgLevel}
        branches={DEFAULT_BRANCHES}
        selectedBranchId={selectedBranchId}
        onSelectBranch={setSelectedBranchId}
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

      <EditCartItemModal
        item={editingItem}
        onClose={() => setEditingItem(null)}
        onSave={handleSaveEditItem}
      />

      <PaymentConfirmationModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        orderNumber={orderNumber}
        subtotal={subtotal}
        tax={tax}
        onConfirm={handleConfirmPayment}
      />
    </div>
  );
}
