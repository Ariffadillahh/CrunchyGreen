import { AxiosError } from "axios";
import {
  GetProductsParams,
  PaginatedProductsResponse,
  ProductItem,
  ProductStatus,
  UpsertProductFormPayload,
} from "@/types/productTypes";
import { axiosInstance } from "../lib/axios";
import toast from "react-hot-toast";

interface ApiErrorResponse {
  message?: string;
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof AxiosError) {
    const data = error.response?.data as ApiErrorResponse | undefined;
    if (data?.message) return data.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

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
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Gagal memuat daftar produk"));
      throw error;
    }
  },

  getProductDetail: async (identifier: string): Promise<ProductItem> => {
    try {
      const response = await axiosInstance.get(`/products/${identifier}`);
      return response.data.data;
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Gagal memuat detail produk"));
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
      return response.data.data;
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Gagal menambahkan produk"));
      throw error;
    }
  },

  createProductsBulk: async (
    payloads: UpsertProductFormPayload[],
  ): Promise<ProductItem[]> => {
    try {
      const formData = new FormData();

      const itemsMeta = payloads.map((item, idx) => {
        if (item.imageFile) {
          formData.append(`image_${idx}`, item.imageFile);
        }
        return {
          name: item.name,
          sku: item.sku || undefined,
          barcode: item.barcode || undefined,
          categoryId: item.categoryId || undefined,
          description: item.description || undefined,
          status: item.status || "ACTIVE",
          branchPrices: item.branchPrices,
        };
      });

      formData.append("products", JSON.stringify(itemsMeta));

      const response = await axiosInstance.post("/products/bulk", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return response.data.data;
    } catch (error: unknown) {
      toast.error(
        getErrorMessage(error, "Gagal menambahkan beberapa produk sekaligus"),
      );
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
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Gagal memperbarui produk"));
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
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Gagal mengubah status produk"));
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
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Gagal menyimpan harga cabang"));
      throw error;
    }
  },

  deleteProduct: async (id: string): Promise<void> => {
    try {
      await axiosInstance.delete(`/products/${id}`);
      toast.success("Produk berhasil dihapus!");
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Gagal menghapus produk"));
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
    } catch (error: unknown) {
      toast.error(
        getErrorMessage(error, "Gagal memperbarui harga & stok cabang"),
      );
      throw error;
    }
  },
};
