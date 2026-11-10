import {
  LayoutDashboard,
  Store,
  Users,
  ShoppingCart,
  Receipt,
  Settings,
  LucideIcon,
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
    title: "Dashboard Admin",
    href: "/admin/dashboard",
    icon: LayoutDashboard,
    roles: ["OWNER", "ADMIN"],
  },
  {
    title: "Dashboard Cabang",
    href: "/manager/dashboard",
    icon: LayoutDashboard,
    roles: ["BRANCH_MANAGER"],
  },
  {
    title: "Kelola Cabang",
    href: "/admin/branches",
    icon: Store,
    roles: ["OWNER", "ADMIN"],
  },
  {
    title: "Kelola Member & Staf",
    href: "/admin/members",
    icon: Users,
    roles: ["OWNER", "ADMIN", "BRANCH_MANAGER"],
  },
  {
    title: "Mesin Kasir (POS)",
    href: "/cashier/pos",
    icon: ShoppingCart,
    roles: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
  },
  {
    title: "Riwayat Transaksi",
    href: "/transactions",
    icon: Receipt,
    roles: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
  },
  {
    title: "Pengaturan",
    href: "/settings",
    icon: Settings,
    roles: ["OWNER", "ADMIN"],
  },
];
