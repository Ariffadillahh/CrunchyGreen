import crypto from "crypto";
import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { redis } from "../lib/redis.js";
import * as authRepo from "../repositories/auth.repository.js";
import {
  ChangePasswordDTO,
  ForgotPasswordDTO,
  LoginDTO,
  RefreshTokenDTO,
  RegisterMemberDTO,
  ResetPasswordDTO,
  UpdateMemberRoleDTO,
  UpdateProfileDTO,
} from "../schema/auth.schema.js";
import {
  enqueueForgotPasswordEmail,
  enqueueMemberCredentialsEmail,
} from "../queues/email.queue.js";

const ACCESS_TOKEN_EXPIRES_IN = "15m";
const REFRESH_TOKEN_DAYS_DEFAULT = 7;
const REFRESH_TOKEN_DAYS_REMEMBER = 30;

const getAccessTokenSecret = (): string => {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret) {
    throw new Error("JWT_ACCESS_SECRET belum diatur di environment variables");
  }
  return secret;
};

class AppError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

const hashToken = (token: string): string => {
  return crypto.createHash("sha256").update(token).digest("hex");
};

const generateTokens = async (
  user: {
    id: string;
    email: string;
    organizationMemberships: { organizationId: string; role: string }[];
    branchMemberships: {
      branchId: string;
      role: string;
      branch: { organizationId: string };
    }[];
  },
  rememberMe: boolean = false,
) => {
  const orgMember = user.organizationMemberships[0];
  const branchMember = user.branchMemberships[0];

  const activeOrganizationId =
    orgMember?.organizationId || branchMember?.branch.organizationId;

  // 1 User = 1 Role
  const organizationRole = orgMember?.role;
  const activeBranchId = organizationRole ? undefined : branchMember?.branchId;
  const branchRole = organizationRole ? undefined : branchMember?.role;

  const accessToken = jwt.sign(
    {
      id: user.id,
      email: user.email,
      activeOrganizationId,
      organizationRole,
      activeBranchId,
      branchRole,
    },
    getAccessTokenSecret(),
    { expiresIn: ACCESS_TOKEN_EXPIRES_IN },
  );

  const rawRefreshToken = crypto.randomBytes(40).toString("hex");
  const refreshTokenHash = hashToken(rawRefreshToken);
  const refreshDays = rememberMe
    ? REFRESH_TOKEN_DAYS_REMEMBER
    : REFRESH_TOKEN_DAYS_DEFAULT;
  const expiresAt = new Date(Date.now() + refreshDays * 24 * 60 * 60 * 1000);

  await authRepo.createSession(user.id, refreshTokenHash, expiresAt);

  return { accessToken, refreshToken: rawRefreshToken };
};

const generateRandomPassword = (length = 10): string => {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const all = upper + lower + digits;

  const chars = [
    upper[crypto.randomInt(0, upper.length)],
    lower[crypto.randomInt(0, lower.length)],
    digits[crypto.randomInt(0, digits.length)],
  ];

  for (let i = chars.length; i < length; i++) {
    chars.push(all[crypto.randomInt(0, all.length)]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join("");
};

export const login = async (data: LoginDTO) => {
  const user = await authRepo.findUserByEmail(data.email);
  if (!user || user.deletedAt) {
    throw new AppError("Email atau password salah", 401);
  }
  if (!user.isActive) throw new AppError("Akun Anda dinonaktifkan", 403);

  const isPasswordValid = await argon2.verify(user.password, data.password);
  if (!isPasswordValid) throw new AppError("Email atau password salah", 401);

  const tokens = await generateTokens(user, data.rememberMe);

  const {
    password: _,
    resetToken: __,
    resetTokenExpiry: ___,
    ...safeUser
  } = user;

  const normalizedUser = {
    ...safeUser,
    branchMemberships:
      safeUser.organizationMemberships.length > 0
        ? []
        : safeUser.branchMemberships,
  };

  return { user: normalizedUser, ...tokens };
};

export const refreshToken = async (data: RefreshTokenDTO) => {
  const tokenHash = hashToken(data.refreshToken);
  const session = await authRepo.findSessionByTokenHash(tokenHash);

  if (!session || session.revokedAt || session.expiresAt < new Date()) {
    throw new AppError("Refresh token tidak valid atau sudah kedaluwarsa", 401);
  }

  if (!session.user.isActive || session.user.deletedAt) {
    throw new AppError("Akun Anda dinonaktifkan atau telah dihapus", 403);
  }

  await authRepo.revokeSession(session.id);
  return generateTokens(session.user);
};

export const forgotPassword = async (data: ForgotPasswordDTO) => {
  const user = await authRepo.findUserByEmail(data.email);
  if (!user || !user.isActive || user.deletedAt) {
    return {
      message: "Jika email terdaftar, instruksi reset password telah dikirim",
    };
  }

  const rawResetToken = crypto.randomBytes(32).toString("hex");
  const hashedResetToken = hashToken(rawResetToken);
  const expiry = new Date(Date.now() + 60 * 60 * 1000);

  await authRepo.setResetToken(user.id, hashedResetToken, expiry);

  await enqueueForgotPasswordEmail({
    email: user.email,
    name: user.name,
    resetToken: rawResetToken,
  });

  return {
    message: "Jika email terdaftar, instruksi reset password telah dikirim",
    ...(process.env.NODE_ENV === "development" && {
      resetToken: rawResetToken,
    }),
  };
};

export const resetPassword = async (data: ResetPasswordDTO) => {
  const hashedToken = hashToken(data.token);
  const user = await authRepo.findUserByResetToken(hashedToken);

  if (!user || user.deletedAt) {
    throw new AppError(
      "Token reset password tidak valid atau sudah kedaluwarsa",
      400,
    );
  }

  const hashedPassword = await argon2.hash(data.newPassword);
  await authRepo.resetPasswordAndRevokeSessions(user.id, hashedPassword);
};

export const updateProfile = async (userId: string, data: UpdateProfileDTO) => {
  const user = await authRepo.findUserById(userId);
  if (!user || user.deletedAt) throw new AppError("User tidak ditemukan", 404);

  if (data.email && data.email !== user.email) {
    const emailTaken = await authRepo.findUserByEmailExcludingId(
      data.email,
      userId,
    );
    if (emailTaken) {
      throw new AppError("Email sudah digunakan oleh akun lain", 409);
    }
  }

  return authRepo.updateUserProfile(userId, data);
};

export const changePassword = async (
  userId: string,
  data: ChangePasswordDTO,
) => {
  const user = await authRepo.findUserById(userId);
  if (!user || user.deletedAt) throw new AppError("User tidak ditemukan", 404);

  const isOldValid = await argon2.verify(user.password, data.oldPassword);
  if (!isOldValid) throw new AppError("Password lama tidak sesuai", 400);

  const isSamePassword = await argon2.verify(user.password, data.newPassword);
  if (isSamePassword) {
    throw new AppError(
      "Password baru tidak boleh sama dengan password lama",
      400,
    );
  }

  const hashedPassword = await argon2.hash(data.newPassword);
  await authRepo.updatePassword(userId, hashedPassword);
  await authRepo.revokeAllUserSessions(userId);
};

export const logout = async (refreshToken?: string, accessToken?: string) => {
  if (refreshToken) {
    const tokenHash = hashToken(refreshToken);
    const session = await authRepo.findSessionByTokenHash(tokenHash);
    if (session && !session.revokedAt) {
      await authRepo.revokeSession(session.id);
    }
  }

  if (accessToken) {
    const decoded = jwt.decode(accessToken) as { exp?: number } | null;
    if (decoded?.exp) {
      const ttl = decoded.exp - Math.floor(Date.now() / 1000);
      if (ttl > 0) {
        await redis.set(
          `blacklist:access:${hashToken(accessToken)}`,
          "1",
          "EX",
          ttl,
        );
      }
    }
  }
};

export const registerMember = async (
  requester: {
    organizationId: string;
    branchId?: string;
    role: string;
  },
  data: RegisterMemberDTO,
) => {
  const existing = await authRepo.findUserByEmail(data.email);
  if (existing) throw new AppError("Email sudah terdaftar", 409);

  if (data.organizationRole && data.branchRole) {
    throw new AppError(
      "Satu user hanya boleh memiliki satu role (Organisasi atau Cabang, tidak keduanya)",
      400,
    );
  }

  if (!data.organizationRole && !data.branchRole) {
    throw new AppError("Role wajib dipilih", 400);
  }

  if (requester.role === "BRANCH_MANAGER") {
    if (!requester.branchId) {
      throw new AppError("Anda tidak terhubung ke cabang manapun", 403);
    }
    if (data.organizationRole) {
      throw new AppError(
        "Branch Manager tidak memiliki izin menetapkan role organisasi",
        403,
      );
    }
    if (data.branchRole && data.branchRole !== "CASHIER") {
      throw new AppError(
        "Branch Manager hanya dapat menambahkan akun Cashier",
        403,
      );
    }

    data.branchId = requester.branchId;
    data.branchRole = "CASHIER";
  } else if (requester.role !== "OWNER" && requester.role !== "ADMIN") {
    throw new AppError("Anda tidak memiliki izin menambahkan anggota", 403);
  }

  if (data.branchRole && !data.branchId) {
    throw new AppError("Branch ID wajib dipilih untuk role cabang", 400);
  }

  let branchName: string | undefined;
  if (data.branchId) {
    const branch = await authRepo.findBranchById(
      requester.organizationId,
      data.branchId,
    );
    if (!branch) {
      throw new AppError("Cabang tidak ditemukan di organisasi ini", 404);
    }
    branchName = branch.name;
  }

  const plainPassword = data.password?.trim() || generateRandomPassword(10);
  const hashedPassword = await argon2.hash(plainPassword);

  const createdUser = await authRepo.createMemberWithRoles({
    name: data.name,
    email: data.email,
    password: hashedPassword,
    organizationId: requester.organizationId,
    organizationRole: data.organizationRole,
    branchId: data.branchId,
    branchRole: data.branchRole,
  });

  const roleLabel =
    data.organizationRole === "OWNER"
      ? "Owner Organisasi"
      : data.organizationRole === "ADMIN"
        ? "Admin Organisasi"
        : data.branchRole === "BRANCH_MANAGER"
          ? "Branch Manager"
          : "Cashier";

  await enqueueMemberCredentialsEmail({
    email: data.email,
    name: data.name,
    temporaryPassword: plainPassword,
    roleLabel,
    branchName,
  });

  return createdUser;
};

export const getBranchMembers = async (
  userId: string,
  organizationId: string,
  branchId?: string,
) => {
  let targetBranchId = branchId;

  if (!targetBranchId) {
    const user = await authRepo.findUserById(userId);
    targetBranchId = user?.branchMemberships?.[0]?.branchId;
  }

  if (!targetBranchId) {
    throw new AppError("Branch ID tidak ditemukan pada akun Anda", 400);
  }

  return authRepo.findBranchMembers(organizationId, targetBranchId);
};

export const getBranchAuthLogs = async (
  userId: string,
  organizationId: string,
  branchId?: string,
  page = 1,
  limit = 10,
) => {
  let targetBranchId = branchId;

  if (!targetBranchId) {
    const user = await authRepo.findUserById(userId);
    targetBranchId = user?.branchMemberships?.[0]?.branchId;
  }

  if (!targetBranchId) {
    throw new AppError("Branch ID tidak ditemukan pada akun Anda", 400);
  }

  return authRepo.findBranchAuthLogs(
    organizationId,
    targetBranchId,
    page,
    limit,
  );
};

/**
 * Helper untuk memvalidasi apakah requester berhak mengubah/menghapus targetUser
 * - OWNER & ADMIN ("Dewa"): bisa kelola siapa saja dalam 1 organisasi (kecuali diri sendiri)
 * - BRANCH_MANAGER: hanya bisa kelola CASHIER yang berada di cabang yang sama
 */
const validateMemberManagementAccess = async (
  requester: {
    id: string;
    organizationId: string;
    branchId?: string;
    role: string;
  },
  targetUserId: string,
) => {
  if (requester.id === targetUserId) {
    throw new AppError(
      "Anda tidak dapat mengubah role atau menghapus akun Anda sendiri",
      400,
    );
  }

  const targetUser = await authRepo.findUserByIdWithOrgScope(
    targetUserId,
    requester.organizationId,
  );

  if (!targetUser || targetUser.deletedAt) {
    throw new AppError("Pengguna tidak ditemukan di organisasi ini", 404);
  }

  const isOrgDewa = requester.role === "OWNER" || requester.role === "ADMIN";
  const isManager = requester.role === "BRANCH_MANAGER";

  if (!isOrgDewa && !isManager) {
    throw new AppError("Anda tidak memiliki akses untuk tindakan ini", 403);
  }

  if (isManager) {
    // Pastikan manager punya branchId
    let managerBranchId = requester.branchId;
    if (!managerBranchId) {
      const managerData = await authRepo.findUserById(requester.id);
      managerBranchId = managerData?.branchMemberships?.[0]?.branchId;
    }

    if (!managerBranchId) {
      throw new AppError("Anda tidak terhubung ke cabang manapun", 403);
    }

    // Manager tidak boleh menyentuh OWNER / ADMIN
    if (targetUser.organizationMemberships.length > 0) {
      throw new AppError(
        "Branch Manager tidak memiliki izin mengelola akun Organisasi",
        403,
      );
    }

    // Target harus CASHIER di cabang yang sama dengan manager
    const targetBranchMember = targetUser.branchMemberships[0];
    if (
      !targetBranchMember ||
      targetBranchMember.role !== "CASHIER" ||
      targetBranchMember.branchId !== managerBranchId
    ) {
      throw new AppError(
        "Branch Manager hanya dapat mengelola Cashier di cabangnya sendiri",
        403,
      );
    }

    return { targetUser, managerBranchId };
  }

  return { targetUser, managerBranchId: undefined };
};

export const updateMemberRole = async (
  requester: {
    id: string;
    organizationId: string;
    branchId?: string;
    role: string;
  },
  targetUserId: string,
  data: UpdateMemberRoleDTO,
) => {
  const { managerBranchId } = await validateMemberManagementAccess(
    requester,
    targetUserId,
  );

  // Jika requester adalah BRANCH_MANAGER, paksa role tetap CASHIER di cabangnya sendiri
  if (requester.role === "BRANCH_MANAGER") {
    if (data.organizationRole || data.branchRole !== "CASHIER") {
      throw new AppError(
        "Branch Manager hanya dapat menetapkan role Cashier",
        403,
      );
    }
    data.branchId = managerBranchId;
    data.branchRole = "CASHIER";
  }

  // Validasi branch tujuan jika di-assign ke role cabang
  if (data.branchId && data.branchRole) {
    const branch = await authRepo.findBranchById(
      requester.organizationId,
      data.branchId,
    );
    if (!branch) {
      throw new AppError("Cabang tidak ditemukan di organisasi ini", 404);
    }
  }

  const updatedUser = await authRepo.replaceUserRoleAndRevokeSessions({
    userId: targetUserId,
    organizationId: requester.organizationId,
    organizationRole: data.organizationRole,
    branchId: data.branchId,
    branchRole: data.branchRole,
  });

  return updatedUser;
};

export const deleteMember = async (
  requester: {
    id: string;
    organizationId: string;
    branchId?: string;
    role: string;
  },
  targetUserId: string,
) => {
  await validateMemberManagementAccess(requester, targetUserId);
  await authRepo.softDeleteMemberAndRevokeSessions(
    targetUserId,
    requester.organizationId,
  );
};
