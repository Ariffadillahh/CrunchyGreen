import { redis } from "../lib/redis.js";
import * as categoryRepo from "../repositories/category.repository.js";
import {
  CreateCategoryDTO,
  GetCategoriesQueryDTO,
  UpdateCategoryDTO,
} from "../schema/category.schema.js";

const CACHE_TTL = 3600;

class AppError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

const invalidateCategoryAndProductCache = async (
  organizationId: string,
): Promise<void> => {
  try {
    const [catKeys, prodKeys] = await Promise.all([
      redis.keys(`org:${organizationId}:categories*`),
      redis.keys(`org:${organizationId}:products:*`),
    ]);
    const allKeys = [...catKeys, ...prodKeys];
    if (allKeys.length > 0) {
      await redis.del(...allKeys);
    }
  } catch (err) {
    console.warn(
      "[CategoryService] Gagal invalidate cache Redis (mungkin penuh/down), dilewati:",
      err instanceof Error ? err.message : err,
    );
  }
};

export const createCategory = async (
  organizationId: string,
  data: CreateCategoryDTO,
) => {
  const exists = await categoryRepo.findByName(organizationId, data.name);
  if (exists)
    throw new AppError("Kategori dengan nama tersebut sudah ada", 409);

  const category = await categoryRepo.create(organizationId, data);
  await invalidateCategoryAndProductCache(organizationId);
  return category;
};

export const getCategories = async (
  organizationId: string,
  query: GetCategoriesQueryDTO,
) => {
  const cacheKey = `org:${organizationId}:categories:${query.search || "all"}`;

  try {
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch (err) {
    console.warn(
      `[CategoryService] Redis GET gagal (${cacheKey}), fallback ke DB:`,
      err instanceof Error ? err.message : err,
    );
  }

  const categories = await categoryRepo.findAll(organizationId, query.search);

  try {
    await redis.set(cacheKey, JSON.stringify(categories), "EX", CACHE_TTL);
  } catch {
    // abaikan jika Redis penuh/down
  }

  return categories;
};

export const getCategoryById = async (
  organizationId: string,
  categoryId: string,
) => {
  const category = await categoryRepo.findById(organizationId, categoryId);
  if (!category) throw new AppError("Kategori tidak ditemukan", 404);
  return category;
};

export const updateCategory = async (
  organizationId: string,
  categoryId: string,
  data: UpdateCategoryDTO,
) => {
  const category = await categoryRepo.findById(organizationId, categoryId);
  if (!category) throw new AppError("Kategori tidak ditemukan", 404);

  if (data.name && data.name !== category.name) {
    const duplicate = await categoryRepo.findByName(organizationId, data.name);
    if (duplicate) throw new AppError("Nama kategori sudah digunakan", 409);
  }

  const updated = await categoryRepo.update(categoryId, data);
  await invalidateCategoryAndProductCache(organizationId);
  return updated;
};

export const deleteCategory = async (
  organizationId: string,
  categoryId: string,
): Promise<void> => {
  const category = await categoryRepo.findById(organizationId, categoryId);
  if (!category) throw new AppError("Kategori tidak ditemukan", 404);

  await categoryRepo.remove(categoryId);
  await invalidateCategoryAndProductCache(organizationId);
};
