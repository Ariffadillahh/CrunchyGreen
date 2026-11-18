import { redis } from "../lib/redis.js";
import { Prisma, ProductStatus } from "../generated/prisma/client.js";
import * as productRepo from "../repositories/product.repository.js";
import * as categoryRepo from "../repositories/category.repository.js";
import { AppError } from "../middlewares/errorHandlerMiddleware.js";
import {
  uploadToCloudinary,
  deleteFromCloudinary,
  extractPublicIdFromUrl,
} from "../middlewares/uploadMiddleware.js";
import {
  BranchPriceInput,
  CreateProductDTO,
  GetProductsQueryDTO,
  UpdateProductDTO,
  UpsertBranchProductDTO,
} from "../schema/product.schema.js";

const CACHE_TTL = 3600;

const invalidateCache = async (organizationId: string): Promise<void> => {
  const [prodKeys, catKeys] = await Promise.all([
    redis.keys(`org:${organizationId}:products:*`),
    redis.keys(`org:${organizationId}:categories*`),
  ]);
  const allKeys = [...prodKeys, ...catKeys];
  if (allKeys.length > 0) {
    await redis.del(...allKeys);
  }
};

export const createProduct = async (
  organizationId: string,
  payload: CreateProductDTO,
  file?: Express.Multer.File,
) => {
  const { branchPrices, ...productData } = payload;

  if (productData.categoryId === "") productData.categoryId = null;
  if (productData.barcode === "") productData.barcode = null;

  if (productData.categoryId) {
    const category = await categoryRepo.findById(
      organizationId,
      productData.categoryId,
    );
    if (!category) throw new AppError("Kategori tidak ditemukan", 404);
  }

  const existingSku = await productRepo.findProductBySku(
    organizationId,
    productData.sku,
  );
  if (existingSku) {
    throw new AppError(`SKU '${productData.sku}' sudah digunakan`, 409);
  }

  if (productData.barcode) {
    const existingBarcode = await productRepo.findProductByBarcode(
      organizationId,
      productData.barcode,
    );
    if (existingBarcode) {
      throw new AppError(
        `Barcode '${productData.barcode}' sudah digunakan`,
        409,
      );
    }
  }

  let uploadedImage: { imageUrl: string; publicId: string } | null = null;
  if (file) {
    uploadedImage = await uploadToCloudinary(
      file.buffer,
      `organizations/${organizationId}/products`,
      file.mimetype,
    );
  }

  try {
    const product = await productRepo.createProductWithBranches(
      organizationId,
      {
        ...productData,
        ...(uploadedImage && { image: uploadedImage.imageUrl }),
      },
      branchPrices,
    );

    await invalidateCache(organizationId);
    return product;
  } catch (error) {
    if (uploadedImage) {
      await deleteFromCloudinary(uploadedImage.publicId).catch(() => {});
    }
    throw error;
  }
};

export const getProducts = async (
  organizationId: string,
  query: GetProductsQueryDTO,
) => {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const { search, categoryId, status, branchId } = query;

  const cacheKey = `org:${organizationId}:products:list:${JSON.stringify({
    page,
    limit,
    search,
    categoryId,
    status,
    branchId,
  })}`;

  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const where: Prisma.ProductWhereInput = {
    organizationId,
    ...(categoryId && { categoryId }),
    ...(status && { status }),
    ...(branchId && { branchProducts: { some: { branchId } } }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { sku: { contains: search, mode: "insensitive" } },
        { barcode: { contains: search, mode: "insensitive" } },
      ],
    }),
  };

  const { total, items } = await productRepo.findProductsPaginated(
    where,
    (page - 1) * limit,
    limit,
    branchId,
  );

  const result = {
    data: items,
    meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };

  await redis.set(cacheKey, JSON.stringify(result), "EX", CACHE_TTL);
  return result;
};

export const getProductDetail = async (
  organizationId: string,
  identifier: string,
) => {
  const cacheKey = `org:${organizationId}:products:detail:${identifier}`;
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const product = await productRepo.findProductDetailByIdentifier(
    organizationId,
    identifier,
  );
  if (!product) throw new AppError("Produk tidak ditemukan", 404);

  await redis.set(cacheKey, JSON.stringify(product), "EX", CACHE_TTL);
  return product;
};

export const updateProduct = async (
  organizationId: string,
  productId: string,
  data: UpdateProductDTO,
  file?: Express.Multer.File,
) => {
  if (!file && Object.keys(data).length === 0) {
    throw new AppError("Tidak ada data yang diubah", 400);
  }

  if (data.categoryId === "") data.categoryId = null;
  if (data.barcode === "") data.barcode = null;

  const existing = await productRepo.findProductById(organizationId, productId);
  if (!existing) throw new AppError("Produk tidak ditemukan", 404);

  if (data.categoryId) {
    const category = await categoryRepo.findById(
      organizationId,
      data.categoryId,
    );
    if (!category) throw new AppError("Kategori tidak ditemukan", 404);
  }

  if (data.sku && data.sku !== existing.sku) {
    const conflict = await productRepo.findProductBySku(
      organizationId,
      data.sku,
    );
    if (conflict) throw new AppError(`SKU '${data.sku}' sudah digunakan`, 409);
  }

  if (data.barcode && data.barcode !== existing.barcode) {
    const conflict = await productRepo.findProductByBarcode(
      organizationId,
      data.barcode,
    );
    if (conflict) {
      throw new AppError(`Barcode '${data.barcode}' sudah digunakan`, 409);
    }
  }

  let uploadedImage: { imageUrl: string; publicId: string } | null = null;
  if (file) {
    uploadedImage = await uploadToCloudinary(
      file.buffer,
      `organizations/${organizationId}/products`,
      file.mimetype,
    );
  }

  try {
    const updated = await productRepo.updateProduct(productId, {
      ...data,
      ...(uploadedImage && { image: uploadedImage.imageUrl }),
    });

    if (uploadedImage && existing.image) {
      const oldPublicId = extractPublicIdFromUrl(existing.image);
      if (oldPublicId) {
        await deleteFromCloudinary(oldPublicId).catch(() => {});
      }
    }

    await invalidateCache(organizationId);
    return updated;
  } catch (error) {
    if (uploadedImage) {
      await deleteFromCloudinary(uploadedImage.publicId).catch(() => {});
    }
    throw error;
  }
};

export const updateProductImage = async (
  organizationId: string,
  productId: string,
  file?: Express.Multer.File,
) => {
  if (!file) throw new AppError("File gambar wajib diunggah", 400);

  const existing = await productRepo.findProductById(organizationId, productId);
  if (!existing) throw new AppError("Produk tidak ditemukan", 404);

  const uploadedImage = await uploadToCloudinary(
    file.buffer,
    `organizations/${organizationId}/products`,
    file.mimetype,
  );

  try {
    const updated = await productRepo.updateProduct(productId, {
      image: uploadedImage.imageUrl,
    });

    if (existing.image) {
      const oldPublicId = extractPublicIdFromUrl(existing.image);
      if (oldPublicId) {
        await deleteFromCloudinary(oldPublicId).catch(() => {});
      }
    }

    await invalidateCache(organizationId);
    return updated;
  } catch (error) {
    await deleteFromCloudinary(uploadedImage.publicId).catch(() => {});
    throw error;
  }
};

export const deleteProductImage = async (
  organizationId: string,
  productId: string,
) => {
  const existing = await productRepo.findProductById(organizationId, productId);
  if (!existing) throw new AppError("Produk tidak ditemukan", 404);

  if (existing.image) {
    const oldPublicId = extractPublicIdFromUrl(existing.image);
    if (oldPublicId) {
      await deleteFromCloudinary(oldPublicId).catch(() => {});
    }
  }

  const updated = await productRepo.updateProduct(productId, { image: null });
  await invalidateCache(organizationId);
  return updated;
};

export const updateProductStatus = async (
  organizationId: string,
  productId: string,
  status: ProductStatus,
) => {
  const existing = await productRepo.findProductById(organizationId, productId);
  if (!existing) throw new AppError("Produk tidak ditemukan", 404);

  const updated = await productRepo.updateProductStatusAndAvailability(
    productId,
    status,
  );
  await invalidateCache(organizationId);
  return updated;
};

export const setBranchProductPricing = async (
  organizationId: string,
  branchId: string,
  productId: string,
  data: UpsertBranchProductDTO,
) => {
  const [product, branch] = await Promise.all([
    productRepo.findProductById(organizationId, productId),
    productRepo.findBranchById(organizationId, branchId),
  ]);

  if (!product) throw new AppError("Produk tidak ditemukan", 404);
  if (!branch) throw new AppError("Cabang tidak ditemukan", 404);

  const isAvailable =
    product.status === "INACTIVE" ? false : (data.isAvailable ?? true);

  const branchProduct = await productRepo.upsertBranchProduct(
    branchId,
    productId,
    data.price,
    isAvailable,
  );

  await invalidateCache(organizationId);
  return branchProduct;
};

export const bulkSetBranchProductPricing = async (
  organizationId: string,
  productId: string,
  branchesPayload: BranchPriceInput[],
) => {
  const product = await productRepo.findProductById(organizationId, productId);
  if (!product) throw new AppError("Produk tidak ditemukan", 404);

  const results = await productRepo.bulkUpsertBranchProducts(
    productId,
    product.status,
    branchesPayload,
  );

  await invalidateCache(organizationId);
  return results;
};
