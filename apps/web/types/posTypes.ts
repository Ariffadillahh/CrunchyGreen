export type PosCategory =
  | "All"
  | "Beverages"
  | "Main Course"
  | "Dessert"
  | "Appetizer";

export interface PosProduct {
  id: string;
  name: string;
  category: Exclude<PosCategory, "All">;
  price: number;
  isAvailable: boolean;
  image: string;
}

export interface CartItem {
  product: PosProduct;
  quantity: number;
  notes: string;
  size: "Small" | "Medium" | "Large";
}

export interface BranchOption {
  id: string;
  name: string;
}

export type OrderType = "Dine-in" | "Take Away";
export type PaymentMethod = "QRIS" | "CASH" | "DEBIT_TRANSFER";

export function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}
