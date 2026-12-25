import { randomInt } from "node:crypto";
import { redis } from "../lib/redis.js";
import { Prisma, ProductStatus } from "@crunchygreen/database";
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
  CreateStockTransferDTO,
  GetProductsQueryDTO,
  UpdateBranchStockDTO,
  UpdateProductDTO,
  UpsertBranchProductDTO,
} from "../schema/product.schema.js";
import prisma from "../lib/prisma.js";

const CACHE_TTL = 3600;

export interface UserSessionContext {
  id: string;
  activeOrganizationId?: string;
  organizationRole?: string;
  activeBranchId?: string;
  branchRole?: string;
}

const resolveTargetBranchId = async (
  user: UserSessionContext | undefined,
  branchId: string,
): Promise<string> => {
  if (!branchId || branchId === "me" || branchId === "current") {
    if (user?.activeBranchId) return user.activeBranchId;
    if (user?.id) {
      const memberBranchId = await productRepo.findBranchIdByUserId(user.id);
      if (memberBranchId) return memberBranchId;
    }
    throw new AppError("Cabang aktif tidak ditemukan pada sesi pengguna", 400);
  }
  return branchId;
};

const resolveOrganizationId = async (
  user?: UserSessionContext,
): Promise<string> => {
  if (user?.activeOrganizationId) {
    return user.activeOrganizationId;
  }

  if (user?.activeBranchId) {
    const orgId = await productRepo.findOrganizationIdByBranchId(
      user.activeBranchId,
    );
    if (orgId) return orgId;
  }

  if (user?.id) {
    const orgId = await productRepo.findOrganizationIdByUserId(user.id);
    if (orgId) return orgId;
  }

  throw new AppError("Organization ID tidak ditemukan pada sesi pengguna", 401);
};

const generateUniqueSku = async (
  organizationId: string,
  productName: string,
): Promise<string> => {
  const prefix =
    productName
      .replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase()
      .slice(0, 3)
      .padEnd(3, "X") || "PRD";

  for (let attempt = 0; attempt < 10; attempt++) {
    const num = randomInt(10000, 99999);
    const candidate = `${prefix}-${num}`;
    const exists = await productRepo.findProductBySku(
      organizationId,
      candidate,
    );
    if (!exists) return candidate;
  }

  return `${prefix}-${Date.now().toString().slice(-6)}`;
};

const generateUniqueEan13Barcode = async (
  organizationId: string,
): Promise<string> => {
  for (let attempt = 0; attempt < 10; attempt++) {
    const body = `899${randomInt(100000000, 999999999)}`;
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      const digit = Number(body[i]);
      sum += i % 2 === 0 ? digit : digit * 3;
    }
    const checkDigit = (10 - (sum % 10)) % 10;
    const candidate = `${body}${checkDigit}`;

    const exists = await productRepo.findProductByBarcode(
      organizationId,
      candidate,
    );
    if (!exists) return candidate;
  }

  throw new AppError("Gagal membuat barcode unik, silakan coba lagi", 500);
};

const deleteKeysByPattern = async (pattern: string): Promise<void> => {
  try {
    const stream = redis.scanStream({
      match: pattern,
      count: 100,
    });

    const keysToDelete: string[] = [];
    for await (const keys of stream) {
      if (Array.isArray(keys) && keys.length > 0) {
        keysToDelete.push(...keys);
      }
    }

    if (keysToDelete.length > 0) {
      await redis.del(...keysToDelete);
    }
  } catch (err) {
    console.warn(
      `[ProductService] Gagal hapus cache pattern (${pattern}), dilewati:`,
      err instanceof Error ? err.message : err,
    );
  }
};

const invalidateCache = async (organizationId: string): Promise<void> => {
  try {
    await Promise.all([
      deleteKeysByPattern(`org:${organizationId}:products*`),
      deleteKeysByPattern(`org:${organizationId}:categories*`),
      deleteKeysByPattern(`org:${organizationId}:branches*`),
      deleteKeysByPattern(`org:${organizationId}:stock-transfers*`),
    ]);
  } catch {
    // abaikan jika Redis penuh/down
  }
};

export const createProduct = async (
  user: UserSessionContext | undefined,
  payload: CreateProductDTO,
  file?: Express.Multer.File,
) => {
  const organizationId = await resolveOrganizationId(user);
  const { branchPrices, ...restData } = payload;

  const categoryId =
    restData.categoryId === "" || !restData.categoryId
      ? null
      : restData.categoryId;

  if (categoryId) {
    const category = await categoryRepo.findById(organizationId, categoryId);
    if (!category) throw new AppError("Kategori tidak ditemukan", 404);
  }

  let sku = restData.sku?.trim() || "";
  if (sku) {
    const existingSku = await productRepo.findProductBySku(organizationId, sku);
    if (existingSku) {
      throw new AppError(`SKU '${sku}' sudah digunakan`, 409);
    }
  } else {
    sku = await generateUniqueSku(organizationId, restData.name);
  }

  let barcode = restData.barcode?.trim() || "";
  if (barcode) {
    const existingBarcode = await productRepo.findProductByBarcode(
      organizationId,
      barcode,
    );
    if (existingBarcode) {
      throw new AppError(`Barcode '${barcode}' sudah digunakan`, 409);
    }
  } else {
    barcode = await generateUniqueEan13Barcode(organizationId);
  }

  let parsedBranchPrices: BranchPriceInput[] | undefined;
  if (Array.isArray(branchPrices)) {
    parsedBranchPrices = branchPrices;
  } else if (typeof branchPrices === "string") {
    try {
      parsedBranchPrices = JSON.parse(branchPrices) as BranchPriceInput[];
    } catch {
      parsedBranchPrices = undefined;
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
        name: restData.name,
        sku,
        barcode,
        categoryId,
        description: restData.description || null,
        status: restData.status || "ACTIVE",
        ...(uploadedImage && { image: uploadedImage.imageUrl }),
      },
      parsedBranchPrices,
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
  user: UserSessionContext | undefined,
  query: GetProductsQueryDTO,
) => {
  const organizationId = await resolveOrganizationId(user);
  const limit = Number(query.limit) || 12;
  const cursor = query.cursor || undefined;
  const { search, categoryId, status } = query;

  const isOrgAdmin =
    user?.organizationRole === "OWNER" || user?.organizationRole === "ADMIN";
  const targetBranchId =
    query.branchId || (!isOrgAdmin ? user?.activeBranchId : undefined);

  const cacheKey = `org:${organizationId}:products:infinite:${JSON.stringify({
    cursor: cursor || "initial",
    limit,
    search: search || "",
    categoryId: categoryId || "",
    status: status || "",
    branchId: targetBranchId || "",
  })}`;

  try {
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch (err) {
    console.warn(
      "[ProductService] Redis GET gagal (getProducts), fallback ke DB:",
      err instanceof Error ? err.message : err,
    );
  }

  const where: Prisma.ProductWhereInput = {
    organizationId,
    deletedAt: null,
    ...(categoryId && { categoryId }),
    ...(status && { status }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { sku: { contains: search, mode: "insensitive" } },
        { barcode: { contains: search, mode: "insensitive" } },
      ],
    }),
  };

  const { total, items, nextCursor, hasNextPage } =
    await productRepo.findProductsInfinite(
      where,
      limit,
      cursor,
      targetBranchId,
    );

  const result = {
    data: items,
    meta: {
      total,
      limit,
      nextCursor,
      hasNextPage,
    },
  };

  try {
    await redis.set(cacheKey, JSON.stringify(result), "EX", CACHE_TTL);
  } catch {
    // abaikan jika Redis penuh/down
  }

  return result;
};

export const getProductDetail = async (
  user: UserSessionContext | undefined,
  identifier: string,
) => {
  const organizationId = await resolveOrganizationId(user);
  const cacheKey = `org:${organizationId}:products:detail:${identifier}`;

  try {
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch (err) {
    console.warn(
      `[ProductService] Redis GET gagal (getProductDetail: ${identifier}), fallback ke DB:`,
      err instanceof Error ? err.message : err,
    );
  }

  const product = await productRepo.findProductDetailByIdentifier(
    organizationId,
    identifier,
  );
  if (!product) throw new AppError("Produk tidak ditemukan", 404);

  try {
    await redis.set(cacheKey, JSON.stringify(product), "EX", CACHE_TTL);
  } catch {
    // abaikan jika Redis penuh/down
  }

  return product;
};

export const updateProduct = async (
  user: UserSessionContext | undefined,
  productId: string,
  data: UpdateProductDTO,
  file?: Express.Multer.File,
) => {
  const organizationId = await resolveOrganizationId(user);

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
  user: UserSessionContext | undefined,
  productId: string,
  file?: Express.Multer.File,
) => {
  const organizationId = await resolveOrganizationId(user);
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
  user: UserSessionContext | undefined,
  productId: string,
) => {
  const organizationId = await resolveOrganizationId(user);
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
  user: UserSessionContext | undefined,
  productId: string,
  status: ProductStatus,
) => {
  const organizationId = await resolveOrganizationId(user);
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
  user: UserSessionContext | undefined,
  branchId: string,
  productId: string,
  data: UpsertBranchProductDTO,
) => {
  const organizationId = await resolveOrganizationId(user);
  const targetBranchId = await resolveTargetBranchId(user, branchId);

  const [product, branch] = await Promise.all([
    productRepo.findProductById(organizationId, productId),
    productRepo.findBranchById(organizationId, targetBranchId),
  ]);

  if (!product) throw new AppError("Produk tidak ditemukan", 404);
  if (!branch) throw new AppError("Cabang tidak ditemukan", 404);

  const isAvailable =
    product.status === "INACTIVE" ? false : (data.isAvailable ?? true);

  const branchProduct = await productRepo.upsertBranchProduct(
    targetBranchId,
    productId,
    data.price,
    isAvailable,
    data.stock,
  );

  await invalidateCache(organizationId);
  return branchProduct;
};

export const bulkSetBranchProductPricing = async (
  user: UserSessionContext | undefined,
  productId: string,
  branchesPayload: BranchPriceInput[],
) => {
  const organizationId = await resolveOrganizationId(user);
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

export const deleteProduct = async (
  user: UserSessionContext | undefined,
  productId: string,
) => {
  const organizationId = await resolveOrganizationId(user);
  const existing = await productRepo.findProductById(organizationId, productId);
  if (!existing) throw new AppError("Produk tidak ditemukan", 404);

  const deleted = await productRepo.softDeleteProduct(productId);
  await invalidateCache(organizationId);
  return deleted;
};

export const updateBranchProductStock = async (
  user: UserSessionContext | undefined,
  branchId: string,
  productId: string,
  data: UpdateBranchStockDTO,
) => {
  const organizationId = await resolveOrganizationId(user);
  const targetBranchId = await resolveTargetBranchId(user, branchId);

  const [product, branch] = await Promise.all([
    productRepo.findProductById(organizationId, productId),
    productRepo.findBranchById(organizationId, targetBranchId),
  ]);

  if (!product) throw new AppError("Produk tidak ditemukan", 404);
  if (!branch) throw new AppError("Cabang tidak ditemukan", 404);

  try {
    const updated = await prisma.$transaction((tx) =>
      productRepo.updateBranchProductStockTx(
        tx,
        targetBranchId,
        productId,
        data.mode ?? "SET",
        data.quantity,
      ),
    );
    await invalidateCache(organizationId);
    return updated;
  } catch (err: unknown) {
    if (err instanceof Error && err.message === "INSUFFICIENT_STOCK") {
      throw new AppError("Stok cabang tidak mencukupi", 400);
    }
    throw err;
  }
};

export const createStockTransfer = async (
  user: UserSessionContext | undefined,
  payload: CreateStockTransferDTO,
) => {
  const organizationId = await resolveOrganizationId(user);

  try {
    const result = await productRepo.createStockTransferTx(
      organizationId,
      user?.id,
      payload,
    );
    await invalidateCache(organizationId);
    return result;
  } catch (err: unknown) {
    if (err instanceof Error) {
      if (err.message === "INSUFFICIENT_STOCK") {
        throw new AppError(
          "Stok cabang asal tidak mencukupi untuk transfer",
          400,
        );
      }
      if (err.message === "BRANCH_NOT_FOUND") {
        throw new AppError("Cabang asal atau tujuan tidak ditemukan", 404);
      }
      if (err.message === "PRODUCT_NOT_FOUND") {
        throw new AppError("Produk tidak ditemukan", 404);
      }
    }
    throw err;
  }
};

export const getStockTransfers = async (
  user: UserSessionContext | undefined,
) => {
  const organizationId = await resolveOrganizationId(user);
  const cacheKey = `org:${organizationId}:stock-transfers:list`;

  try {
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch (err) {
    console.warn(
      "[ProductService] Redis GET gagal (getStockTransfers), fallback ke DB:",
      err instanceof Error ? err.message : err,
    );
  }

  const transfers = await productRepo.findStockTransfers(organizationId);

  try {
    await redis.set(cacheKey, JSON.stringify(transfers), "EX", CACHE_TTL);
  } catch {
    // abaikan jika Redis penuh/down
  }

  return transfers;
};

export const createProductsBulk = async (
  user: UserSessionContext | undefined,
  rawProducts: CreateProductDTO[] | string,
  files: Express.Multer.File[] = [],
) => {
  const organizationId = await resolveOrganizationId(user);

  let items: CreateProductDTO[];
  if (typeof rawProducts === "string") {
    try {
      items = JSON.parse(rawProducts) as CreateProductDTO[];
    } catch {
      throw new AppError("Format data produk tidak valid", 400);
    }
  } else {
    items = rawProducts;
  }

  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError("Minimal 1 produk wajib dikirimkan", 400);
  }

  if (items.length > 50) {
    throw new AppError("Maksimal 50 produk dalam sekali tambah", 400);
  }

  const fileMap = new Map<string, Express.Multer.File>();
  for (const file of files) {
    fileMap.set(file.fieldname, file);
  }

  const usedSkusInBatch = new Set<string>();
  const usedBarcodesInBatch = new Set<string>();
  const uploadedImages: { imageUrl: string; publicId: string }[] = [];

  try {
    const preparedItems: Array<{
      productData: Omit<CreateProductDTO, "branchPrices" | "sku"> & {
        sku: string;
      };
      branchPrices?: BranchPriceInput[];
    }> = [];

    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx];
      const name = item.name?.trim();
      if (!name) {
        throw new AppError(`Produk #${idx + 1}: Nama produk wajib diisi`, 400);
      }

      const categoryId =
        item.categoryId === "" || !item.categoryId ? null : item.categoryId;

      if (categoryId) {
        const category = await categoryRepo.findById(
          organizationId,
          categoryId,
        );
        if (!category) {
          throw new AppError(
            `Produk #${idx + 1} (${name}): Kategori tidak ditemukan`,
            404,
          );
        }
      }

      let sku = item.sku?.trim() || "";
      if (sku) {
        if (usedSkusInBatch.has(sku)) {
          throw new AppError(`SKU '${sku}' duplikat dalam daftar input`, 409);
        }
        const existingSku = await productRepo.findProductBySku(
          organizationId,
          sku,
        );
        if (existingSku) {
          throw new AppError(`SKU '${sku}' sudah digunakan`, 409);
        }
      } else {
        do {
          sku = await generateUniqueSku(organizationId, name);
        } while (usedSkusInBatch.has(sku));
      }
      usedSkusInBatch.add(sku);

      let barcode = item.barcode?.trim() || "";
      if (barcode) {
        if (usedBarcodesInBatch.has(barcode)) {
          throw new AppError(
            `Barcode '${barcode}' duplikat dalam daftar input`,
            409,
          );
        }
        const existingBarcode = await productRepo.findProductByBarcode(
          organizationId,
          barcode,
        );
        if (existingBarcode) {
          throw new AppError(`Barcode '${barcode}' sudah digunakan`, 409);
        }
      } else {
        do {
          barcode = await generateUniqueEan13Barcode(organizationId);
        } while (usedBarcodesInBatch.has(barcode));
      }
      usedBarcodesInBatch.add(barcode);

      let parsedBranchPrices: BranchPriceInput[] | undefined;
      if (Array.isArray(item.branchPrices)) {
        parsedBranchPrices = item.branchPrices;
      } else if (typeof item.branchPrices === "string") {
        try {
          parsedBranchPrices = JSON.parse(
            item.branchPrices,
          ) as BranchPriceInput[];
        } catch {
          parsedBranchPrices = undefined;
        }
      }

      const matchedFile = fileMap.get(`image_${idx}`);
      let imageUrl: string | undefined;
      if (matchedFile) {
        const uploaded = await uploadToCloudinary(
          matchedFile.buffer,
          `organizations/${organizationId}/products`,
          matchedFile.mimetype,
        );
        uploadedImages.push(uploaded);
        imageUrl = uploaded.imageUrl;
      }

      preparedItems.push({
        productData: {
          name,
          sku,
          barcode,
          categoryId,
          description: item.description?.trim() || null,
          status: item.status || "ACTIVE",
          ...(imageUrl && { image: imageUrl }),
        },
        branchPrices: parsedBranchPrices,
      });
    }

    const createdProducts = await productRepo.createProductsBulkWithBranches(
      organizationId,
      preparedItems,
    );

    await invalidateCache(organizationId);
    return createdProducts;
  } catch (error) {
    if (uploadedImages.length > 0) {
      await Promise.all(
        uploadedImages.map((img) =>
          deleteFromCloudinary(img.publicId).catch(() => {}),
        ),
      );
    }
    throw error;
  }
};
