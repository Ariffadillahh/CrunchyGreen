import { prisma } from "../lib/prisma.js";
import { Prisma } from "../generated/prisma/client.js";
import {
  CreateCategoryDTO,
  UpdateCategoryDTO,
} from "../schema/category.schema.js";

export const findByName = (organizationId: string, name: string) => {
  return prisma.productCategory.findUnique({
    where: { organizationId_name: { organizationId, name } },
  });
};

export const findById = (organizationId: string, id: string) => {
  return prisma.productCategory.findFirst({
    where: { id, organizationId },
    include: { _count: { select: { products: true } } },
  });
};

export const findAll = (organizationId: string, search?: string) => {
  const where: Prisma.ProductCategoryWhereInput = {
    organizationId,
    ...(search && {
      name: { contains: search, mode: "insensitive" },
    }),
  };

  return prisma.productCategory.findMany({
    where,
    include: { _count: { select: { products: true } } },
    orderBy: { name: "asc" },
  });
};

export const create = (organizationId: string, data: CreateCategoryDTO) => {
  return prisma.productCategory.create({
    data: { ...data, organizationId },
  });
};

export const update = (id: string, data: UpdateCategoryDTO) => {
  return prisma.productCategory.update({
    where: { id },
    data,
  });
};

export const remove = (id: string) => {
  return prisma.productCategory.delete({
    where: { id },
  });
};
