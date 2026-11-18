"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search, ArrowUpRight, LucideIcon } from "lucide-react";
import { BaseModal } from "../ui/BaseModal";

export interface MenuItem {
  title: string;
  href: string;
  icon: LucideIcon;
}

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  menus: MenuItem[];
}

export default function SearchModal({
  isOpen,
  onClose,
  menus,
}: SearchModalProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSearchQuery("");
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return menus;
    return menus.filter((item) => item.title.toLowerCase().includes(q));
  }, [menus, searchQuery]);

  return (
    <BaseModal isOpen={isOpen} onClose={onClose} title="Pencarian Cepat">
      <div className="space-y-4">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari halaman atau menu..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-blue-500/50 focus:ring-2 focus:ring-blue-500/10 transition-all"
          />
        </div>

        <div className="max-h-64 overflow-y-auto -mx-2 px-2 custom-scrollbar">
          <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Navigasi Menu
          </p>

          {searchResults.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-400">
              Tidak ada hasil untuk &ldquo;{searchQuery}&rdquo;
            </div>
          ) : (
            <div className="mt-1 space-y-1">
              {searchResults.map((menu) => {
                const Icon = menu.icon;
                const isActive =
                  pathname === menu.href ||
                  pathname.startsWith(`${menu.href}/`);

                return (
                  <button
                    key={menu.href}
                    type="button"
                    onClick={() => {
                      onClose();
                      router.push(menu.href);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[#F3F5F9] text-slate-900 font-semibold"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon
                        className={`w-4 h-4 ${
                          isActive ? "text-blue-600" : "text-slate-400"
                        }`}
                      />
                      <span>{menu.title}</span>
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-slate-400" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </BaseModal>
  );
}
