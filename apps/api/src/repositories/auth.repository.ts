import { prisma } from "../lib/prisma.js";
import { OrganizationRole, BranchRole } from "@crunchygreen/database";

export const findUserByEmail = (email: string) => {
  return prisma.user.findFirst({
    where: { email, deletedAt: null },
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
      deletedAt: null,
      NOT: { id: excludeUserId },
    },
  });
};

export const findUserById = (id: string) => {
  return prisma.user.findFirst({
    where: { id, deletedAt: null },
    include: {
      organizationMemberships: true,
      branchMemberships: {
        include: { branch: { select: { id: true, organizationId: true } } },
      },
    },
  });
};

export const findUserByIdWithOrgScope = (
  userId: string,
  organizationId: string,
) => {
  return prisma.user.findFirst({
    where: {
      id: userId,
      deletedAt: null,
      OR: [
        {
          organizationMemberships: {
            some: { organizationId },
          },
        },
        {
          branchMemberships: {
            some: {
              branch: { organizationId },
            },
          },
        },
      ],
    },
    include: {
      organizationMemberships: {
        where: { organizationId },
      },
      branchMemberships: {
        where: { branch: { organizationId } },
        include: {
          branch: { select: { id: true, organizationId: true, name: true } },
        },
      },
    },
  });
};

export const findUserByResetToken = (resetToken: string) => {
  return prisma.user.findFirst({
    where: {
      resetToken,
      deletedAt: null,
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
    where: { id: branchId, organizationId, deletedAt: null },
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

export const replaceUserRoleAndRevokeSessions = (data: {
  userId: string;
  organizationId: string;
  organizationRole?: OrganizationRole;
  branchId?: string;
  branchRole?: BranchRole;
}) => {
  return prisma.$transaction(async (tx) => {
    // Hapus role lama (baik di organisasi maupun di seluruh cabang organisasi ini)
    await tx.organizationMember.deleteMany({
      where: {
        userId: data.userId,
        organizationId: data.organizationId,
      },
    });

    await tx.branchMember.deleteMany({
      where: {
        userId: data.userId,
        branch: { organizationId: data.organizationId },
      },
    });

    // Pasang role baru secara eksklusif (1 User = 1 Role)
    if (data.organizationRole) {
      await tx.organizationMember.create({
        data: {
          userId: data.userId,
          organizationId: data.organizationId,
          role: data.organizationRole,
        },
      });
    } else if (data.branchId && data.branchRole) {
      await tx.branchMember.create({
        data: {
          userId: data.userId,
          branchId: data.branchId,
          role: data.branchRole,
        },
      });
    }

    // Cabut sesi aktif agar user login ulang dengan hak akses baru
    await tx.authentication.updateMany({
      where: { userId: data.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return tx.user.findUnique({
      where: { id: data.userId },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        createdAt: true,
        organizationMemberships: {
          where: { organizationId: data.organizationId },
        },
        branchMemberships: {
          where: { branch: { organizationId: data.organizationId } },
          include: {
            branch: { select: { id: true, name: true, code: true } },
          },
        },
      },
    });
  });
};

export const softDeleteMemberAndRevokeSessions = (
  userId: string,
  organizationId: string,
) => {
  return prisma.$transaction(async (tx) => {
    const targetUser = await tx.user.findUnique({
      where: { id: userId },
      select: { email: true, deletedAt: true },
    });

    // Hapus membership dari organisasi & cabang
    await tx.organizationMember.deleteMany({
      where: { userId, organizationId },
    });

    await tx.branchMember.deleteMany({
      where: {
        userId,
        branch: { organizationId },
      },
    });

    // Soft delete user & ubah email agar jika didaftarkan ulang tidak bentrok @unique
    if (targetUser && !targetUser.deletedAt) {
      await tx.user.update({
        where: { id: userId },
        data: {
          isActive: false,
          deletedAt: new Date(),
          email: `${targetUser.email}__deleted_${Date.now()}`,
        },
      });
    }

    // Cabut semua sesi aktif
    await tx.authentication.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  });
};

export const findBranchMembers = async (
  organizationId: string,
  branchId: string,
) => {
  const users = await prisma.user.findMany({
    where: {
      deletedAt: null,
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
