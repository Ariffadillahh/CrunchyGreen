import {
  LayoutDashboard,
  Store,
  Users,
  ShoppingCart,
  Receipt,
  Settings,
  LucideIcon,
  CakeSlice,
} from "lucide-react";

export type RoleType = "OWNER" | "ADMIN" | "BRANCH_MANAGER" | "CASHIER";

export interface MenuItem {
  title: string;
  href: string;
  icon: LucideIcon;
  roles: RoleType[];
}

export const SIDEBAR_MENU: MenuItem[] = [
  {
    title: "Dashboard",
    href: "/admin/dashboard",
    icon: LayoutDashboard,
    roles: ["OWNER", "ADMIN"],
  },
  {
    title: "Manajemen Cabang",
    href: "/admin/branches",
    icon: Store,
    roles: ["OWNER", "ADMIN"],
  },
  {
    title: "Manajemen Pengguna",
    href: "/admin/members",
    icon: Users,
    roles: ["OWNER", "ADMIN"],
  },
  {
    title: "Manajemen Produk",
    href: "/admin/products",
    icon: CakeSlice,
    roles: ["OWNER", "ADMIN"],
  },
  {
    title: "Kasir",
    href: "/admin/pos",
    icon: ShoppingCart,
    roles: ["OWNER", "ADMIN"],
  },
  {
    title: "Transaksi",
    href: "/admin/transactions",
    icon: Receipt,
    roles: ["OWNER", "ADMIN"],
  },
  {
    title: "Pengaturan",
    href: "/admin/settings",
    icon: Settings,
    roles: ["OWNER", "ADMIN"],
  },

  {
    title: "Dashboard",
    href: "/manager/dashboard",
    icon: LayoutDashboard,
    roles: ["BRANCH_MANAGER"],
  },
  {
    title: "Manajemen Produk",
    href: "/manager/products",
    icon: CakeSlice,
    roles: ["BRANCH_MANAGER"],
  },
  {
    title: "Manajemen Staf",
    href: "/manager/members",
    icon: Users,
    roles: ["BRANCH_MANAGER"],
  },
  {
    title: "Kasir",
    href: "/manager/pos",
    icon: ShoppingCart,
    roles: ["BRANCH_MANAGER"],
  },
  {
    title: "Transaksi",
    href: "/manager/transactions",
    icon: Receipt,
    roles: ["BRANCH_MANAGER"],
  },

  {
    title: "Dashboard",
    href: "/cashier/dashboard",
    icon: LayoutDashboard,
    roles: ["CASHIER"],
  },
  {
    title: "Kasir",
    href: "/cashier/pos",
    icon: ShoppingCart,
    roles: ["CASHIER"],
  },
  {
    title: "Transaksi",
    href: "/cashier/transactions",
    icon: Receipt,
    roles: ["CASHIER"],
  },
];
