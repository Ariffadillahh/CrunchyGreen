import { prisma } from "../lib/prisma.js";
import { CreateBranchDTO, UpdateBranchDTO } from "../schema/branch.schema.js";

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

export const findBranchesByOrganization = (
  organizationId: string,
  includeInactive = true,
) => {
  return prisma.branch.findMany({
    where: {
      organizationId,
      deletedAt: null,
      ...(includeInactive ? {} : { isActive: true }),
    },
    include: {
      _count: {
        select: {
          members: true,
          branchProducts: true,
          transactions: true,
        },
      },
    },
    orderBy: [{ createdAt: "asc" }, { name: "asc" }],
  });
};

export const findBranchById = (organizationId: string, id: string) => {
  return prisma.branch.findFirst({
    where: { id, organizationId, deletedAt: null },
    include: {
      _count: {
        select: {
          members: true,
          branchProducts: true,
          transactions: true,
        },
      },
    },
  });
};

export const findBranchByCode = (organizationId: string, code: string) => {
  return prisma.branch.findFirst({
    where: {
      organizationId,
      code,
      deletedAt: null,
    },
  });
};

export const createBranch = (organizationId: string, data: CreateBranchDTO) => {
  return prisma.branch.create({
    data: {
      name: data.name,
      code: data.code.toUpperCase(),
      address: data.address ?? null,
      phone: data.phone ?? null,
      isActive: data.isActive ?? true,
      organizationId,
    },
  });
};

export const updateBranch = (id: string, data: UpdateBranchDTO) => {
  return prisma.branch.update({
    where: { id },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.code !== undefined && { code: data.code.toUpperCase() }),
      ...(data.address !== undefined && { address: data.address }),
      ...(data.phone !== undefined && { phone: data.phone }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
    },
  });
};

export const deleteBranch = (id: string) => {
  return prisma.$transaction(async (tx) => {
    await tx.branchProduct.updateMany({
      where: { branchId: id },
      data: { isAvailable: false },
    });

    return tx.branch.update({
      where: { id },
      data: {
        isActive: false,
        deletedAt: new Date(),
      },
    });
  });
};
