import { prisma } from "../lib/prisma.js";
import { Prisma, ProductStatus } from "../generated/prisma/client.js";
import {
  BranchPriceInput,
  CreateProductDTO,
  UpdateProductDTO,
} from "../schema/product.schema.js";

export const findProductById = (organizationId: string, id: string) => {
  return prisma.product.findFirst({
    where: { id, organizationId },
  });
};

export const findProductBySku = (organizationId: string, sku: string) => {
  return prisma.product.findUnique({
    where: { organizationId_sku: { organizationId, sku } },
  });
};

export const findProductByBarcode = (
  organizationId: string,
  barcode: string,
) => {
  return prisma.product.findUnique({
    where: { organizationId_barcode: { organizationId, barcode } },
  });
};

export const findProductDetailByIdentifier = (
  organizationId: string,
  identifier: string,
) => {
  return prisma.product.findFirst({
    where: {
      organizationId,
      OR: [{ id: identifier }, { sku: identifier }, { barcode: identifier }],
    },
    include: {
      category: true,
      branchProducts: {
        include: { branch: { select: { id: true, name: true, code: true } } },
      },
    },
  });
};

export const findProductsPaginated = async (
  where: Prisma.ProductWhereInput,
  skip: number,
  take: number,
  branchId?: string,
) => {
  const [total, items] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      include: {
        category: { select: { id: true, name: true } },
        branchProducts: {
          ...(branchId && { where: { branchId } }),
          select: {
            id: true,
            branchId: true,
            price: true,
            isAvailable: true,
            branch: { select: { name: true, code: true } },
          },
        },
      },
      skip,
      take,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return { total, items };
};

export const createProductWithBranches = (
  organizationId: string,
  productData: Omit<CreateProductDTO, "branchPrices">,
  branchPrices?: BranchPriceInput[],
) => {
  return prisma.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: {
        ...productData,
        organizationId,
      },
      include: { category: true },
    });

    if (branchPrices && branchPrices.length > 0) {
      const validBranches = await tx.branch.findMany({
        where: {
          organizationId,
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
    where: { id: branchId, organizationId },
  });
};

export const upsertBranchProduct = (
  branchId: string,
  productId: string,
  price: number,
  isAvailable: boolean,
) => {
  return prisma.branchProduct.upsert({
    where: { branchId_productId: { branchId, productId } },
    update: { price, isAvailable },
    create: { branchId, productId, price, isAvailable },
    include: {
      branch: { select: { id: true, name: true, code: true } },
      product: { select: { id: true, name: true, sku: true } },
    },
  });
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
        update: { price: item.price, isAvailable },
        create: {
          branchId: item.branchId,
          productId,
          price: item.price,
          isAvailable,
        },
      });
    });
    return Promise.all(ops);
  });
};
