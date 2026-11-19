import {
  GetProductsParams,
  PaginatedProductsResponse,
  ProductItem,
  ProductStatus,
  UpsertProductFormPayload,
} from "@/types/productTypes";
import { axiosInstance } from "../lib/axios";
import toast from "react-hot-toast";

function buildProductFormData(payload: UpsertProductFormPayload): FormData {
  const formData = new FormData();
  formData.append("name", payload.name);
  formData.append("sku", payload.sku);

  if (payload.barcode !== undefined) {
    formData.append("barcode", payload.barcode);
  }
  if (payload.categoryId !== undefined) {
    formData.append("categoryId", payload.categoryId);
  }
  if (payload.description !== undefined) {
    formData.append("description", payload.description);
  }
  if (payload.status) {
    formData.append("status", payload.status);
  }
  if (payload.imageFile) {
    formData.append("image", payload.imageFile);
  }
  if (payload.branchPrices && payload.branchPrices.length > 0) {
    formData.append("branchPrices", JSON.stringify(payload.branchPrices));
  }

  return formData;
}

export const productService = {
  getProducts: async (
    params: GetProductsParams,
  ): Promise<PaginatedProductsResponse> => {
    try {
      const response = await axiosInstance.get("/products", {
        params: {
          page: params.page ?? 1,
          limit: params.limit ?? 12,
          ...(params.search ? { search: params.search } : {}),
          ...(params.categoryId ? { categoryId: params.categoryId } : {}),
          ...(params.status ? { status: params.status } : {}),
          ...(params.branchId ? { branchId: params.branchId } : {}),
        },
      });
      return {
        data: response.data.data,
        meta: response.data.meta,
      };
    } catch (error: any) {
      const msg =
        error?.response?.data?.message || "Gagal memuat daftar produk";
      toast.error(msg);
      throw error;
    }
  },

  getProductDetail: async (identifier: string): Promise<ProductItem> => {
    try {
      const response = await axiosInstance.get(`/products/${identifier}`);
      return response.data.data;
    } catch (error: any) {
      const msg =
        error?.response?.data?.message || "Gagal memuat detail produk";
      toast.error(msg);
      throw error;
    }
  },

  createProduct: async (
    payload: UpsertProductFormPayload,
  ): Promise<ProductItem> => {
    try {
      const formData = buildProductFormData(payload);
      const response = await axiosInstance.post("/products", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success("Produk baru berhasil ditambahkan!");
      return response.data.data;
    } catch (error: any) {
      const msg = error?.response?.data?.message || "Gagal menambahkan produk";
      toast.error(msg);
      throw error;
    }
  },

  updateProduct: async (
    id: string,
    payload: UpsertProductFormPayload,
  ): Promise<ProductItem> => {
    try {
      const formData = buildProductFormData(payload);
      const response = await axiosInstance.patch(`/products/${id}`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success("Produk berhasil diperbarui!");
      return response.data.data;
    } catch (error: any) {
      const msg = error?.response?.data?.message || "Gagal memperbarui produk";
      toast.error(msg);
      throw error;
    }
  },

  updateProductStatus: async (
    id: string,
    status: ProductStatus,
  ): Promise<ProductItem> => {
    try {
      const response = await axiosInstance.patch(`/products/${id}/status`, {
        status,
      });
      toast.success(
        status === "ACTIVE"
          ? "Produk berhasil diaktifkan"
          : "Produk dinonaktifkan",
      );
      return response.data.data;
    } catch (error: any) {
      const msg =
        error?.response?.data?.message || "Gagal mengubah status produk";
      toast.error(msg);
      throw error;
    }
  },

  bulkSetBranchPricing: async (
    productId: string,
    branches: { branchId: string; price: number; isAvailable: boolean }[],
  ) => {
    try {
      const response = await axiosInstance.put(
        `/products/${productId}/branch-pricing`,
        { branches },
      );
      return response.data.data;
    } catch (error: any) {
      const msg =
        error?.response?.data?.message || "Gagal menyimpan harga cabang";
      toast.error(msg);
      throw error;
    }
  },

  deleteProduct: async (id: string): Promise<void> => {
    try {
      await axiosInstance.delete(`/products/${id}`);
      toast.success("Produk berhasil dihapus!");
    } catch (error: any) {
      const msg = error?.response?.data?.message || "Gagal menghapus produk";
      toast.error(msg);
      throw error;
    }
  },

  setBranchProductPricing: async (
    branchId: string,
    productId: string,
    payload: { price: number; stock?: number; isAvailable: boolean },
  ) => {
    try {
      const { data } = await axiosInstance.put(
        `/products/branches/${branchId}/products/${productId}`,
        payload,
      );
      toast.success("Harga & stok cabang diperbarui!");
      return data.data;
    } catch (error: any) {
      const msg =
        error?.response?.data?.message ||
        "Gagal memperbarui harga & stok cabang";
      toast.error(msg);
      throw error;
    }
  },
};
