import { prisma } from "../lib/prisma.js";
import { Prisma, ProductStatus } from "@crunchygreen/database";
import {
  BranchPriceInput,
  CreateProductDTO,
  CreateStockTransferDTO,
  UpdateProductDTO,
} from "../schema/product.schema.js";

export const findOrganizationIdByBranchId = async (
  branchId: string,
): Promise<string | null> => {
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, deletedAt: null },
    select: { organizationId: true },
  });
  return branch?.organizationId ?? null;
};

export const findOrganizationIdByUserId = async (
  userId: string,
): Promise<string | null> => {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: {
      organizationMemberships: {
        select: { organizationId: true },
        take: 1,
      },
      branchMemberships: {
        where: { branch: { deletedAt: null } },
        select: {
          branch: { select: { organizationId: true } },
        },
        take: 1,
      },
    },
  });

  return (
    user?.organizationMemberships[0]?.organizationId ??
    user?.branchMemberships[0]?.branch?.organizationId ??
    null
  );
};

export const findProductById = (organizationId: string, id: string) => {
  return prisma.product.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
};

export const findProductBySku = (organizationId: string, sku: string) => {
  return prisma.product.findFirst({
    where: { organizationId, sku, deletedAt: null },
  });
};

export const findProductByBarcode = (
  organizationId: string,
  barcode: string,
) => {
  return prisma.product.findFirst({
    where: { organizationId, barcode, deletedAt: null },
  });
};

export const findProductDetailByIdentifier = (
  organizationId: string,
  identifier: string,
) => {
  return prisma.product.findFirst({
    where: {
      organizationId,
      deletedAt: null,
      OR: [{ id: identifier }, { sku: identifier }, { barcode: identifier }],
    },
    include: {
      category: true,
      branchProducts: {
        where: { branch: { deletedAt: null } },
        include: { branch: { select: { id: true, name: true, code: true } } },
      },
    },
  });
};

export const findProductsInfinite = async (
  where: Prisma.ProductWhereInput,
  limit: number,
  cursor?: string,
  branchId?: string,
) => {
  const activeWhere: Prisma.ProductWhereInput = {
    ...where,
    deletedAt: null,
  };

  const [total, rawItems] = await Promise.all([
    prisma.product.count({ where: activeWhere }),
    prisma.product.findMany({
      where: activeWhere,
      include: {
        category: { select: { id: true, name: true } },
        branchProducts: {
          where: {
            ...(branchId && { branchId }),
            branch: { deletedAt: null },
          },
          select: {
            id: true,
            branchId: true,
            price: true,
            stock: true,
            isAvailable: true,
            branch: { select: { name: true, code: true } },
          },
        },
      },
      take: limit + 1,
      ...(cursor && {
        cursor: { id: cursor },
        skip: 1,
      }),
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    }),
  ]);

  const hasNextPage = rawItems.length > limit;
  const items = hasNextPage ? rawItems.slice(0, limit) : rawItems;
  const nextCursor = hasNextPage ? items[items.length - 1].id : null;

  return { total, items, nextCursor, hasNextPage };
};

export const createProductWithBranches = (
  organizationId: string,
  productData: Omit<CreateProductDTO, "branchPrices" | "sku"> & { sku: string },
  branchPrices?: BranchPriceInput[],
) => {
  return prisma.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: {
        name: productData.name,
        sku: productData.sku,
        barcode: productData.barcode ?? null,
        categoryId: productData.categoryId ?? null,
        description: productData.description ?? null,
        status: productData.status ?? "ACTIVE",
        ...(productData.image !== undefined && { image: productData.image }),
        organizationId,
      },
      include: {
        category: true,
        branchProducts: {
          select: {
            id: true,
            branchId: true,
            price: true,
            stock: true,
            isAvailable: true,
            branch: { select: { name: true, code: true } },
          },
        },
      },
    });

    if (branchPrices && branchPrices.length > 0) {
      const validBranches = await tx.branch.findMany({
        where: {
          organizationId,
          deletedAt: null,
          id: { in: branchPrices.map((b) => b.branchId) },
        },
        select: { id: true },
      });
      const validBranchIds = new Set(validBranches.map((b) => b.id));

      const validData: Prisma.BranchProductCreateManyInput[] = branchPrices
        .filter((bp) => validBranchIds.has(bp.branchId))
        .map((bp) => ({
          branchId: bp.branchId,
          productId: created.id,
          price: bp.price,
          stock: bp.stock ?? 0,
          isAvailable:
            created.status === "INACTIVE" ? false : (bp.isAvailable ?? true),
        }));

      if (validData.length > 0) {
        await tx.branchProduct.createMany({ data: validData });
      }
    }

    return created;
  });
};

export const updateProduct = (id: string, data: UpdateProductDTO) => {
  return prisma.product.update({
    where: { id },
    data,
    include: { category: true },
  });
};

export const updateProductStatusAndAvailability = (
  id: string,
  status: ProductStatus,
) => {
  return prisma.$transaction(async (tx) => {
    const prod = await tx.product.update({
      where: { id },
      data: { status },
    });

    if (status === "INACTIVE") {
      await tx.branchProduct.updateMany({
        where: { productId: id },
        data: { isAvailable: false },
      });
    }

    return prod;
  });
};

export const findBranchById = (organizationId: string, branchId: string) => {
  return prisma.branch.findFirst({
    where: { id: branchId, organizationId, deletedAt: null },
  });
};

export const upsertBranchProduct = (
  branchId: string,
  productId: string,
  price: number,
  isAvailable: boolean,
  stock?: number,
) => {
  return prisma.branchProduct.upsert({
    where: { branchId_productId: { branchId, productId } },
    update: {
      price,
      isAvailable,
      ...(stock !== undefined && { stock }),
    },
    create: {
      branchId,
      productId,
      price,
      stock: stock ?? 0,
      isAvailable,
    },
    include: {
      branch: { select: { id: true, name: true, code: true } },
      product: { select: { id: true, name: true, sku: true } },
    },
  });
};

export const updateBranchProductStockTx = async (
  tx: Prisma.TransactionClient,
  branchId: string,
  productId: string,
  mode: "SET" | "ADD" | "SUBTRACT",
  quantity: number,
  fallbackPrice = 0,
) => {
  const existing = await tx.branchProduct.findUnique({
    where: { branchId_productId: { branchId, productId } },
  });

  const currentStock = existing?.stock ?? 0;
  let nextStock = currentStock;

  if (mode === "SET") nextStock = quantity;
  if (mode === "ADD") nextStock = currentStock + quantity;
  if (mode === "SUBTRACT") nextStock = currentStock - quantity;

  if (nextStock < 0) {
    throw new Error("INSUFFICIENT_STOCK");
  }

  if (existing) {
    return tx.branchProduct.update({
      where: { branchId_productId: { branchId, productId } },
      data: {
        stock: nextStock,
        ...(nextStock === 0 && { isAvailable: false }),
      },
    });
  }

  return tx.branchProduct.create({
    data: {
      branchId,
      productId,
      price: fallbackPrice,
      stock: nextStock,
      isAvailable: nextStock > 0,
    },
  });
};

export const createStockTransferTx = async (
  organizationId: string,
  userId: string | undefined,
  data: CreateStockTransferDTO,
) => {
  return prisma.$transaction(async (tx) => {
    const [sourceBranch, targetBranch, product] = await Promise.all([
      tx.branch.findFirst({
        where: { id: data.fromBranchId, organizationId, deletedAt: null },
      }),
      tx.branch.findFirst({
        where: { id: data.toBranchId, organizationId, deletedAt: null },
      }),
      tx.product.findFirst({
        where: { id: data.productId, organizationId, deletedAt: null },
      }),
    ]);

    if (!sourceBranch || !targetBranch) {
      throw new Error("BRANCH_NOT_FOUND");
    }
    if (!product) {
      throw new Error("PRODUCT_NOT_FOUND");
    }

    const sourceBp = await tx.branchProduct.findUnique({
      where: {
        branchId_productId: {
          branchId: data.fromBranchId,
          productId: data.productId,
        },
      },
    });

    if (!sourceBp || sourceBp.stock < data.quantity) {
      throw new Error("INSUFFICIENT_STOCK");
    }

    const updatedSource = await tx.branchProduct.update({
      where: {
        branchId_productId: {
          branchId: data.fromBranchId,
          productId: data.productId,
        },
      },
      data: {
        stock: sourceBp.stock - data.quantity,
        ...(sourceBp.stock - data.quantity === 0 && { isAvailable: false }),
      },
    });

    const targetBp = await tx.branchProduct.findUnique({
      where: {
        branchId_productId: {
          branchId: data.toBranchId,
          productId: data.productId,
        },
      },
    });

    const updatedTarget = await tx.branchProduct.upsert({
      where: {
        branchId_productId: {
          branchId: data.toBranchId,
          productId: data.productId,
        },
      },
      update: {
        stock: { increment: data.quantity },
        ...(product.status === "ACTIVE" && { isAvailable: true }),
      },
      create: {
        branchId: data.toBranchId,
        productId: data.productId,
        price: targetBp?.price ?? sourceBp.price,
        stock: data.quantity,
        isAvailable: product.status === "ACTIVE",
      },
    });

    const transfer = await tx.stockTransfer.create({
      data: {
        organizationId,
        fromBranchId: data.fromBranchId,
        toBranchId: data.toBranchId,
        productId: data.productId,
        quantity: data.quantity,
        notes: data.notes ?? null,
        createdById: userId ?? null,
      },
      include: {
        fromBranch: { select: { id: true, name: true, code: true } },
        toBranch: { select: { id: true, name: true, code: true } },
        product: { select: { id: true, name: true, sku: true, image: true } },
      },
    });

    return { transfer, updatedSource, updatedTarget };
  });
};

export const findStockTransfers = async (
  organizationId: string,
  limit = 20,
) => {
  const transfers = await prisma.stockTransfer.findMany({
    where: { organizationId },
    include: {
      fromBranch: { select: { id: true, name: true, code: true } },
      toBranch: { select: { id: true, name: true, code: true } },
      product: { select: { id: true, name: true, sku: true, image: true } },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  const creatorIds = Array.from(
    new Set(
      transfers
        .map((t) => t.createdById)
        .filter((id): id is string => Boolean(id)),
    ),
  );

  const creators =
    creatorIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: creatorIds } },
          select: {
            id: true,
            name: true,
            email: true,
            organizationMemberships: {
              where: { organizationId },
              select: { role: true },
            },
            branchMemberships: {
              where: { branch: { organizationId } },
              select: { role: true },
            },
          },
        })
      : [];

  const creatorMap = new Map(creators.map((u) => [u.id, u]));

  return transfers.map((t) => ({
    ...t,
    createdBy: t.createdById ? (creatorMap.get(t.createdById) ?? null) : null,
  }));
};

export const bulkUpsertBranchProducts = (
  productId: string,
  productStatus: ProductStatus,
  branchesPayload: BranchPriceInput[],
) => {
  return prisma.$transaction(async (tx) => {
    const ops = branchesPayload.map((item) => {
      const isAvailable =
        productStatus === "INACTIVE" ? false : (item.isAvailable ?? true);
      return tx.branchProduct.upsert({
        where: { branchId_productId: { branchId: item.branchId, productId } },
        update: {
          price: item.price,
          ...(item.stock !== undefined && { stock: item.stock }),
          isAvailable,
        },
        create: {
          branchId: item.branchId,
          productId,
          price: item.price,
          stock: item.stock ?? 0,
          isAvailable,
        },
      });
    });
    return Promise.all(ops);
  });
};

export const softDeleteProduct = (id: string) => {
  return prisma.$transaction(async (tx) => {
    await tx.branchProduct.updateMany({
      where: { productId: id },
      data: { isAvailable: false },
    });

    return tx.product.update({
      where: { id },
      data: {
        status: "INACTIVE",
        deletedAt: new Date(),
      },
    });
  });
};

export const findBranchIdByUserId = async (
  userId: string,
): Promise<string | null> => {
  const membership = await prisma.branchMember.findFirst({
    where: { userId, branch: { deletedAt: null } },
    select: { branchId: true },
  });
  return membership?.branchId ?? null;
};

export const createProductsBulkWithBranches = (
  organizationId: string,
  items: Array<{
    productData: Omit<CreateProductDTO, "branchPrices" | "sku"> & {
      sku: string;
    };
    branchPrices?: BranchPriceInput[];
  }>,
) => {
  return prisma.$transaction(async (tx) => {
    const validBranches = await tx.branch.findMany({
      where: { organizationId, deletedAt: null },
      select: { id: true },
    });
    const validBranchIds = new Set(validBranches.map((b) => b.id));

    const results = [];

    for (const { productData, branchPrices } of items) {
      const created = await tx.product.create({
        data: {
          name: productData.name,
          sku: productData.sku,
          barcode: productData.barcode ?? null,
          categoryId: productData.categoryId ?? null,
          description: productData.description ?? null,
          status: productData.status ?? "ACTIVE",
          ...(productData.image !== undefined && { image: productData.image }),
          organizationId,
        },
        include: {
          category: true,
          branchProducts: {
            select: {
              id: true,
              branchId: true,
              price: true,
              stock: true,
              isAvailable: true,
              branch: { select: { name: true, code: true } },
            },
          },
        },
      });

      if (branchPrices && branchPrices.length > 0) {
        const validData: Prisma.BranchProductCreateManyInput[] = branchPrices
          .filter((bp) => validBranchIds.has(bp.branchId))
          .map((bp) => ({
            branchId: bp.branchId,
            productId: created.id,
            price: bp.price,
            stock: bp.stock ?? 0,
            isAvailable:
              created.status === "INACTIVE" ? false : (bp.isAvailable ?? true),
          }));

        if (validData.length > 0) {
          await tx.branchProduct.createMany({ data: validData });
        }
      }

      results.push(created);
    }

    return results;
  });
};
