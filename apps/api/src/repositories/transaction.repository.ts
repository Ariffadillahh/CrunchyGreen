import { prisma } from "../lib/prisma.js";
import { Prisma } from "@crunchygreen/database";

export const findOrganizationIdByBranchId = async (
  branchId: string,
): Promise<string | null> => {
  const branch = await prisma.branch.findUnique({
    where: { id: branchId },
    select: { organizationId: true },
  });
  return branch?.organizationId ?? null;
};

export const findOrganizationIdByUserId = async (
  userId: string,
): Promise<string | null> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      organizationMemberships: {
        select: { organizationId: true },
        take: 1,
      },
      branchMemberships: {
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

export const findUserAccessContext = async (userId: string) => {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      isActive: true,
      organizationMemberships: {
        select: { organizationId: true, role: true },
        take: 1,
      },
      branchMemberships: {
        select: {
          branchId: true,
          role: true,
          branch: { select: { organizationId: true } },
        },
        take: 1,
      },
    },
  });
};

export const findBranchIdByUserId = async (
  userId: string,
): Promise<string | null> => {
  const membership = await prisma.branchMember.findFirst({
    where: { userId },
    select: { branchId: true },
  });
  return membership?.branchId ?? null;
};

export const findBranchById = (organizationId: string, branchId: string) => {
  return prisma.branch.findFirst({
    where: { id: branchId, organizationId },
    select: {
      id: true,
      name: true,
      code: true,
      address: true,
      phone: true,
      isActive: true,
    },
  });
};

export const findActiveBranchesByOrganization = (organizationId: string) => {
  return prisma.branch.findMany({
    where: { organizationId, isActive: true },
    select: {
      id: true,
      name: true,
      code: true,
      address: true,
      phone: true,
    },
    orderBy: { name: "asc" },
  });
};

export const findActiveDiscounts = (organizationId: string, now: Date) => {
  return prisma.discount.findMany({
    where: {
      organizationId,
      isActive: true,
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      ],
    },
    orderBy: { name: "asc" },
  });
};

export const findActiveTaxes = (organizationId: string) => {
  return prisma.tax.findMany({
    where: { organizationId, isActive: true },
    orderBy: { name: "asc" },
  });
};

export const findActiveSalesChannels = (organizationId: string) => {
  return prisma.salesChannel.findMany({
    where: { organizationId, isActive: true },
    orderBy: { name: "asc" },
  });
};

export const findVoucherByCode = (organizationId: string, code: string) => {
  return prisma.voucher.findFirst({
    where: {
      organizationId,
      code: { equals: code, mode: "insensitive" },
    },
  });
};

export const transactionDetailInclude = {
  organization: {
    select: { id: true, name: true, slug: true },
  },
  branch: {
    select: { id: true, name: true, code: true, address: true, phone: true },
  },
  createdBy: {
    select: { id: true, name: true, email: true },
  },
  salesChannel: {
    select: { id: true, name: true, code: true },
  },
  items: {
    orderBy: { createdAt: "asc" as const },
  },
  payments: {
    orderBy: { createdAt: "asc" as const },
  },
  refunds: {
    orderBy: { createdAt: "desc" as const },
  },
} satisfies Prisma.TransactionInclude;

export const findTransactionsPaginated = async (
  where: Prisma.TransactionWhereInput,
  page: number,
  limit: number,
) => {
  const skip = (page - 1) * limit;
  const [total, items] = await Promise.all([
    prisma.transaction.count({ where }),
    prisma.transaction.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true, code: true } },
        createdBy: { select: { id: true, name: true, email: true } },
        salesChannel: { select: { id: true, name: true, code: true } },
        payments: {
          select: {
            id: true,
            method: true,
            status: true,
            amount: true,
            reference: true,
            paidAt: true,
          },
          orderBy: { createdAt: "asc" },
        },
        refunds: {
          select: {
            id: true,
            refundNumber: true,
            amount: true,
            method: true,
            status: true,
            processedAt: true,
          },
          orderBy: { createdAt: "desc" },
        },
        _count: {
          select: { items: true },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
  ]);

  return { total, items };
};

export const findTransactionById = (organizationId: string, id: string) => {
  return prisma.transaction.findFirst({
    where: { id, organizationId },
    include: transactionDetailInclude,
  });
};

export const findRefundById = (organizationId: string, refundId: string) => {
  return prisma.refund.findFirst({
    where: {
      id: refundId,
      transaction: { organizationId },
    },
    include: {
      transaction: {
        include: {
          payments: true,
          refunds: true,
        },
      },
    },
  });
};

export const findRefundsPaginated = async (
  where: Prisma.RefundWhereInput,
  summaryWhere: Prisma.RefundWhereInput,
  page: number,
  limit: number,
) => {
  const skip = (page - 1) * limit;
  const [total, items, statusCounts] = await prisma.$transaction([
    prisma.refund.count({ where }),
    prisma.refund.findMany({
      where,
      include: {
        transaction: {
          select: {
            id: true,
            transactionNumber: true,
            status: true,
            totalAmount: true,
            createdAt: true,
            branch: { select: { id: true, name: true, code: true } },
            createdBy: { select: { id: true, name: true, email: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.refund.groupBy({
      by: ["status"],
      where: summaryWhere,
      orderBy: { status: "asc" },
      _count: { _all: true },
    }),
  ]);

  const summary = {
    pending: 0,
    approved: 0,
    completed: 0,
    rejected: 0,
    total: 0,
  };

  for (const row of statusCounts) {
    const count =
      typeof row._count === "object" && row._count ? (row._count._all ?? 0) : 0;
    summary.total += count;
    if (row.status === "PENDING") summary.pending = count;
    if (row.status === "APPROVED") summary.approved = count;
    if (row.status === "COMPLETED") summary.completed = count;
    if (row.status === "REJECTED") summary.rejected = count;
  }

  return { total, items, summary };
};

export const findTransactionsForReport = (
  where: Prisma.TransactionWhereInput,
) => {
  return prisma.transaction.findMany({
    where,
    include: {
      branch: { select: { id: true, name: true, code: true } },
      salesChannel: { select: { id: true, name: true, code: true } },
      discount: { select: { type: true, value: true } },
      voucher: { select: { type: true, value: true } },
      items: {
        select: {
          productId: true,
          productName: true,
          productSku: true,
          quantity: true,
          subtotal: true,
        },
      },
      payments: {
        select: {
          method: true,
          status: true,
          amount: true,
        },
      },
      refunds: {
        select: {
          amount: true,
          status: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });
};
