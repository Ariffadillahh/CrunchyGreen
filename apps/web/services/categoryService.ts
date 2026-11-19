import {
  CategoryItem,
  CreateCategoryPayload,
  UpdateCategoryPayload,
} from "@/types/categoryTypes";
import { axiosInstance } from "../lib/axios";
import toast from "react-hot-toast";

export const categoryService = {
  getCategories: async (search?: string): Promise<CategoryItem[]> => {
    try {
      const response = await axiosInstance.get("/categories", {
        params: search ? { search } : undefined,
      });
      return response.data.data;
    } catch (error: any) {
      const msg =
        error?.response?.data?.message || "Gagal memuat daftar kategori";
      toast.error(msg);
      throw error;
    }
  },

  getCategoryDetail: async (id: string): Promise<CategoryItem> => {
    try {
      const response = await axiosInstance.get(`/categories/${id}`);
      return response.data.data;
    } catch (error: any) {
      const msg =
        error?.response?.data?.message || "Gagal memuat detail kategori";
      toast.error(msg);
      throw error;
    }
  },

  createCategory: async (
    payload: CreateCategoryPayload,
  ): Promise<CategoryItem> => {
    try {
      const response = await axiosInstance.post("/categories", payload);
      toast.success("Kategori baru berhasil ditambahkan!");
      return response.data.data;
    } catch (error: any) {
      const msg =
        error?.response?.data?.message || "Gagal menambahkan kategori";
      toast.error(msg);
      throw error;
    }
  },

  updateCategory: async (
    id: string,
    payload: UpdateCategoryPayload,
  ): Promise<CategoryItem> => {
    try {
      const response = await axiosInstance.patch(`/categories/${id}`, payload);
      toast.success("Kategori berhasil diperbarui!");
      return response.data.data;
    } catch (error: any) {
      const msg =
        error?.response?.data?.message || "Gagal memperbarui kategori";
      toast.error(msg);
      throw error;
    }
  },

  deleteCategory: async (id: string): Promise<void> => {
    try {
      await axiosInstance.delete(`/categories/${id}`);
      toast.success("Kategori berhasil dihapus!");
    } catch (error: any) {
      const msg = error?.response?.data?.message || "Gagal menghapus kategori";
      toast.error(msg);
      throw error;
    }
  },
};
