import { prisma } from "../lib/prisma.js";
import { OrganizationRole, BranchRole } from "@crunchygreen/database";

export const findUserByEmail = (email: string) => {
  return prisma.user.findUnique({
    where: { email },
    include: {
      organizationMemberships: {
        include: {
          organization: { select: { id: true, name: true, slug: true } },
        },
      },
      branchMemberships: {
        include: {
          branch: {
            select: { id: true, organizationId: true, name: true, code: true },
          },
        },
      },
    },
  });
};

export const findUserByEmailExcludingId = (
  email: string,
  excludeUserId: string,
) => {
  return prisma.user.findFirst({
    where: {
      email,
      NOT: { id: excludeUserId },
    },
  });
};

export const findUserById = (id: string) => {
  return prisma.user.findUnique({
    where: { id },
    include: {
      organizationMemberships: true,
      branchMemberships: {
        include: { branch: { select: { id: true, organizationId: true } } },
      },
    },
  });
};

export const findUserByResetToken = (resetToken: string) => {
  return prisma.user.findFirst({
    where: {
      resetToken,
      resetTokenExpiry: { gt: new Date() },
    },
  });
};

export const updateUserProfile = (
  userId: string,
  data: { name: string; email?: string },
) => {
  return prisma.user.update({
    where: { id: userId },
    data: {
      name: data.name,
      ...(data.email && { email: data.email }),
    },
    select: {
      id: true,
      name: true,
      email: true,
      isActive: true,
      organizationMemberships: {
        include: {
          organization: { select: { id: true, name: true, slug: true } },
        },
      },
      branchMemberships: {
        include: {
          branch: {
            select: { id: true, organizationId: true, name: true, code: true },
          },
        },
      },
    },
  });
};

export const createSession = (
  userId: string,
  refreshTokenHash: string,
  expiresAt: Date,
) => {
  return prisma.authentication.create({
    data: {
      userId,
      refreshTokenHash,
      expiresAt,
    },
  });
};

export const findSessionByTokenHash = (refreshTokenHash: string) => {
  return prisma.authentication.findUnique({
    where: { refreshTokenHash },
    include: {
      user: {
        include: {
          organizationMemberships: true,
          branchMemberships: {
            include: { branch: { select: { id: true, organizationId: true } } },
          },
        },
      },
    },
  });
};

export const revokeSession = (id: string) => {
  return prisma.authentication.update({
    where: { id },
    data: { revokedAt: new Date() },
  });
};

export const revokeAllUserSessions = (userId: string) => {
  return prisma.authentication.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
};

export const setResetToken = (
  userId: string,
  resetToken: string,
  resetTokenExpiry: Date,
) => {
  return prisma.user.update({
    where: { id: userId },
    data: { resetToken, resetTokenExpiry },
  });
};

export const resetPasswordAndRevokeSessions = (
  userId: string,
  hashedPassword: string,
) => {
  return prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: {
        password: hashedPassword,
        resetToken: null,
        resetTokenExpiry: null,
      },
    }),
    prisma.authentication.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
};

export const updatePassword = (userId: string, hashedPassword: string) => {
  return prisma.user.update({
    where: { id: userId },
    data: { password: hashedPassword },
  });
};

export const findBranchById = (organizationId: string, branchId: string) => {
  return prisma.branch.findFirst({
    where: { id: branchId, organizationId },
  });
};

export const createMemberWithRoles = (data: {
  name: string;
  email: string;
  password: string;
  organizationId: string;
  organizationRole?: OrganizationRole;
  branchId?: string;
  branchRole?: BranchRole;
}) => {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: data.name,
        email: data.email,
        password: data.password,
      },
    });

    // Eksklusif: hanya buat salah satu relasi role
    if (data.organizationRole) {
      await tx.organizationMember.create({
        data: {
          userId: user.id,
          organizationId: data.organizationId,
          role: data.organizationRole,
        },
      });
    } else if (data.branchId && data.branchRole) {
      await tx.branchMember.create({
        data: {
          userId: user.id,
          branchId: data.branchId,
          role: data.branchRole,
        },
      });
    }

    return tx.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        createdAt: true,
        organizationMemberships: true,
        branchMemberships: true,
      },
    });
  });
};

export const findBranchMembers = async (
  organizationId: string,
  branchId: string,
) => {
  const users = await prisma.user.findMany({
    where: {
      branchMemberships: {
        some: { branchId },
      },
      organizationMemberships: {
        none: {
          organizationId,
          role: { in: ["OWNER", "ADMIN"] },
        },
      },
    },
    select: {
      id: true,
      name: true,
      email: true,
      isActive: true,
      createdAt: true,
      branchMemberships: {
        where: { branchId },
        select: {
          id: true,
          role: true,
          branch: {
            select: { id: true, name: true, code: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const userIds = users.map((u) => u.id);
  const latestSessions = await prisma.authentication.findMany({
    where: { userId: { in: userIds } },
    orderBy: { createdAt: "desc" },
    distinct: ["userId"],
    select: {
      id: true,
      userId: true,
      createdAt: true,
      revokedAt: true,
      expiresAt: true,
    },
  });

  const sessionMap = new Map(latestSessions.map((s) => [s.userId, s]));

  return users.map((u) => {
    const lastSession = sessionMap.get(u.id);
    return {
      ...u,
      authentications: lastSession ? [lastSession] : [],
    };
  });
};

export const findBranchAuthLogs = async (
  organizationId: string,
  branchId: string,
  page = 1,
  limit = 10,
) => {
  const skip = (page - 1) * limit;

  const whereClause = {
    user: {
      branchMemberships: {
        some: { branchId },
      },
      organizationMemberships: {
        none: {
          organizationId,
          role: { in: ["OWNER" as const, "ADMIN" as const] },
        },
      },
    },
  };

  const [logs, total] = await prisma.$transaction([
    prisma.authentication.findMany({
      where: whereClause,
      select: {
        id: true,
        createdAt: true,
        revokedAt: true,
        expiresAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            branchMemberships: {
              where: { branchId },
              select: { role: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.authentication.count({ where: whereClause }),
  ]);

  return {
    logs,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};
