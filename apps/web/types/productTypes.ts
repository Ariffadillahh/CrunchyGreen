export type ProductStatus = "ACTIVE" | "INACTIVE";

export interface BranchProductItem {
  id: string;
  branchId: string;
  productId?: string;
  price: number | string;
  stock?: number;
  isAvailable: boolean;
  branch?: {
    id?: string;
    name: string;
    code?: string;
  };
}

export interface ProductItem {
  id: string;
  organizationId: string;
  categoryId: string | null;
  sku: string;
  barcode: string | null;
  name: string;
  description?: string | null;
  basePrice?: number;
  image: string | null;
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
  category?: {
    id: string;
    name: string;
  } | null;
  branchProducts?: BranchProductItem[];
}

export interface PaginatedProductsResponse {
  data: ProductItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface GetProductsParams {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
  status?: ProductStatus | "";
  branchId?: string;
}

export interface BranchPricePayload {
  branchId: string;
  price: number;
  isAvailable?: boolean;
}

export interface UpsertProductFormPayload {
  name: string;
  sku: string;
  barcode?: string;
  categoryId?: string;
  description?: string;
  status?: ProductStatus;
  imageFile?: File | null;
  branchPrices?: BranchPricePayload[];
}
