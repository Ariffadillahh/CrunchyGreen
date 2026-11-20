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

interface RoleGroupConfig {
  prefix: string;
  roles: RoleType[];
  items: Array<{
    title: string;
    path: string;
    icon: LucideIcon;
  }>;
}

const ROLE_MENU_GROUPS: RoleGroupConfig[] = [
  {
    prefix: "/admin",
    roles: ["OWNER", "ADMIN"],
    items: [
      { title: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
      { title: "Manajemen Cabang", path: "/branches", icon: Store },
      { title: "Manajemen Pengguna", path: "/members", icon: Users },
      { title: "Manajemen Produk", path: "/products", icon: CakeSlice },
      { title: "Kasir", path: "/pos", icon: ShoppingCart },
      { title: "Transaksi", path: "/transactions", icon: Receipt },
      { title: "Pengaturan", path: "/settings", icon: Settings },
    ],
  },
  {
    prefix: "/manager",
    roles: ["BRANCH_MANAGER"],
    items: [
      { title: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
      { title: "Manajemen Produk", path: "/products", icon: CakeSlice },
      { title: "Manajemen Staf", path: "/members", icon: Users },
      { title: "Kasir", path: "/pos", icon: ShoppingCart },
      { title: "Transaksi", path: "/transactions", icon: Receipt },
    ],
  },
  {
    prefix: "/cashier",
    roles: ["CASHIER"],
    items: [
      { title: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
      { title: "Kasir", path: "/pos", icon: ShoppingCart },
      { title: "Transaksi", path: "/transactions", icon: Receipt },
    ],
  },
];

export const SIDEBAR_MENU: MenuItem[] = ROLE_MENU_GROUPS.flatMap((group) =>
  group.items.map((item) => ({
    title: item.title,
    href: `${group.prefix}${item.path}`,
    icon: item.icon,
    roles: group.roles,
  })),
);
