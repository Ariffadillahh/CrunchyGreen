import { PaymentMethod, formatRupiah } from "./transactionTypes";

export interface PosProduct {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  categoryId: string | null;
  categoryName: string;
  price: number;
  stock: number;
  isAvailable: boolean;
  image: string | null;
}

export interface CartItem {
  product: PosProduct;
  quantity: number;
}

export interface BranchOption {
  id: string;
  name: string;
  code?: string;
}

export type OrderType = "Dine-in" | "Take Away";

export type { PaymentMethod };
export { formatRupiah };
