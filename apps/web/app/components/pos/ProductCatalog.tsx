"use client";

import React, { useState } from "react";
import { Search, RefreshCw, Plus, X, Store, Info, SearchX } from "lucide-react";
import {
  BranchOption,
  PosCategory,
  PosProduct,
  formatRupiah,
} from "../../../types/posTypes";

interface ProductCatalogProps {
  products: PosProduct[];
  categories: readonly PosCategory[];
  selectedCategory: PosCategory;
  onSelectCategory: (cat: PosCategory) => void;
  categoryCounts: Record<string, number>;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  isOrgLevel: boolean;
  branches: BranchOption[];
  selectedBranchId: string;
  onSelectBranch: (id: string) => void;
  activeBranchName: string;
  roleLabel: string;
  getProductQtyInCart: (productId: string) => number;
  onAddToCart: (product: PosProduct) => void;
}

export default function ProductCatalog({
  products,
  categories,
  selectedCategory,
  onSelectCategory,
  categoryCounts,
  searchQuery,
  onSearchChange,
  isRefreshing,
  onRefresh,
  isOrgLevel,
  branches,
  selectedBranchId,
  onSelectBranch,
  activeBranchName,
  roleLabel,
  getProductQtyInCart,
  onAddToCart,
}: ProductCatalogProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);

  return (
    <div
      className="flex-1 flex flex-col min-w-0 h-full bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 overflow-hidden"
      onClick={() => setPinnedId(null)}
    >
      {/* Top Bar: Info Cabang & Role */}
      <div className="flex flex-col gap-3 pb-4 border-b border-slate-100 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 text-neutral-900 text-xs font-semibold">
              <Store className="w-3.5 h-3.5 shrink-0" />
              {isOrgLevel ? (
                <select
                  value={selectedBranchId}
                  onChange={(e) => onSelectBranch(e.target.value)}
                  className="bg-transparent font-semibold text-neutral-900 focus:outline-none cursor-pointer"
                >
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="truncate max-w-[160px] sm:max-w-none">
                  {activeBranchName}
                </span>
              )}
            </span>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Open
            </span>
          </div>

          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Mode: {roleLabel}
          </span>
        </div>

        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 xl:pb-0 custom-scrollbar">
            {categories.map((category) => {
              const isSelected = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => onSelectCategory(category)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    isSelected
                      ? "bg-[#222222] text-white shadow-2xs"
                      : "bg-slate-50 text-slate-600 hover:bg-neutral-100 hover:text-neutral-900"
                  }`}
                >
                  <span>{category}</span>
                  <span
                    className={`px-1.5 py-0.5 text-[10px] rounded-md ${
                      isSelected
                        ? "bg-white/20 text-white"
                        : "bg-white text-slate-500 border border-slate-200/70"
                    }`}
                  >
                    {categoryCounts[category] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 hover:text-neutral-900 transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <div className="relative flex-1 sm:w-48">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search Menu..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900 transition-all"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pt-4 pb-16 md:pb-2 pr-1 custom-scrollbar">
        {products.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-slate-100 mb-3">
              <SearchX className="w-6 h-6 text-slate-400" strokeWidth={1.7} />
            </div>

            <p className="text-sm font-semibold text-neutral-800">
              Menu tidak ditemukan
            </p>
            <p className="text-xs text-slate-400 mt-1 max-w-xs">
              Coba ubah kata kunci pencarian atau pilih kategori lain.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3.5">
            {products.map((product) => {
              const qtyInCart = getProductQtyInCart(product.id);
              const isInfoOpen =
                hoveredId === product.id || pinnedId === product.id;

              return (
                <div
                  key={product.id}
                  className="group relative flex flex-col bg-white border border-slate-200/80 rounded-2xl p-2.5 hover:border-neutral-300 hover:shadow-sm transition-all"
                >
                  <div className="relative isolate transform-gpu aspect-[4/3] w-full rounded-xl overflow-hidden bg-slate-100">
                    <img
                      src={product.image}
                      alt={product.name}
                      className={`w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-105 ${
                        !product.isAvailable ? "grayscale opacity-75" : ""
                      }`}
                    />

                    {!isInfoOpen && (
                      <span
                        title={
                          product.isAvailable ? "Available" : "Not Available"
                        }
                        className="absolute top-2 left-2 z-10 flex items-center justify-center w-6 h-6 rounded-full bg-white/95 shadow-2xs"
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            product.isAvailable
                              ? "bg-emerald-500"
                              : "bg-rose-500"
                          }`}
                        />
                      </span>
                    )}

                    <button
                      type="button"
                      onPointerEnter={(e) => {
                        if (e.pointerType === "mouse") {
                          setHoveredId(product.id);
                        }
                      }}
                      onPointerLeave={(e) => {
                        if (e.pointerType === "mouse") {
                          setHoveredId((prev) =>
                            prev === product.id ? null : prev,
                          );
                        }
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPinnedId((prev) =>
                          prev === product.id ? null : product.id,
                        );
                      }}
                      aria-label={`Detail ${product.name}`}
                      className={`absolute top-2 right-2 z-20 flex items-center justify-center w-7 h-7 rounded-full shadow-2xs transition-colors cursor-pointer ${
                        isInfoOpen
                          ? "bg-white text-neutral-900"
                          : "bg-white/95 text-neutral-800 hover:bg-[#222222] hover:text-white"
                      }`}
                    >
                      <Info className="w-3.5 h-3.5" />
                    </button>

                    {isInfoOpen && (
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          setPinnedId(null);
                          setHoveredId(null);
                        }}
                        className="absolute inset-0 z-10 rounded-xl bg-neutral-950/90 p-2.5 flex flex-col justify-between text-white cursor-pointer"
                      >
                        <div className="pr-8">
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              product.isAvailable
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-rose-500/20 text-rose-300"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                product.isAvailable
                                  ? "bg-emerald-400"
                                  : "bg-rose-400"
                              }`}
                            />
                            {product.isAvailable
                              ? "Available"
                              : "Not Available"}
                          </span>
                        </div>

                        <div className="space-y-0.5">
                          <p className="text-xs font-bold leading-tight text-white line-clamp-2">
                            {product.name}
                          </p>
                          <div className="flex items-center justify-between gap-1 pt-0.5">
                            <span className="text-[10px] text-neutral-300 truncate">
                              {product.category}
                            </span>
                            <span className="text-[11px] font-extrabold text-amber-200 shrink-0">
                              {formatRupiah(product.price)}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Nama Menu & Harga */}
                  <div className="pt-2.5 pb-2.5 px-1 space-y-1">
                    <h4
                      title={product.name}
                      className="text-xs sm:text-sm font-bold text-neutral-900 line-clamp-2 leading-snug"
                    >
                      {product.name}
                    </h4>
                    <p className="text-xs font-semibold text-slate-600">
                      {formatRupiah(product.price)}
                    </p>
                  </div>

                  {!product.isAvailable ? (
                    <button
                      type="button"
                      disabled
                      className="mt-auto w-full py-2 px-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-400 flex items-center justify-center gap-1 cursor-not-allowed"
                    >
                      <X className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Habis</span>
                    </button>
                  ) : qtyInCart > 0 ? (
                    <button
                      type="button"
                      onClick={() => onAddToCart(product)}
                      className="mt-auto w-full py-2 px-2 rounded-xl text-xs font-semibold bg-white text-neutral-900 border border-neutral-300 hover:bg-neutral-50 transition-colors cursor-pointer truncate"
                    >
                      Add More ({qtyInCart})
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onAddToCart(product)}
                      className="mt-auto w-full py-2 px-2 rounded-xl text-xs font-semibold bg-[#222222] text-white hover:bg-black flex items-center justify-center gap-1 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Add to Cart</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
