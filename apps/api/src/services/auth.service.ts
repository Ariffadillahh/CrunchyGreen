import argon2 from "argon2";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { AuthRepository } from "../repositories/auth.repository.js";
import { AppError } from "../middlewares/errorHandlerMiddleware.js";
import { BranchRole, OrganizationRole } from "../generated/prisma/enums.js";
import { redis } from "../lib/redis.js";

export class AuthService {
  private authRepo: AuthRepository;

  constructor() {
    this.authRepo = new AuthRepository();
  }

  private getAccessSecret(): string {
    return (
      process.env.JWT_ACCESS_SECRET ||
      process.env.JWT_SECRET ||
      "default_access_secret_key_123"
    );
  }

  private getRefreshSecret(): string {
    return process.env.JWT_REFRESH_SECRET || "default_refresh_secret_key_123";
  }

  async registerMember(
    creatorUserId: string,
    payload: {
      name: string;
      email: string;
      password: string;
      organizationId: string;
      orgRole?: OrganizationRole;
      branchId?: string;
      branchRole?: BranchRole;
    },
  ) {
    const creatorOrgMember = await this.authRepo.checkOrgMemberRole(
      creatorUserId,
      payload.organizationId,
    );

    const isOrgAdminOrOwner =
      creatorOrgMember &&
      (creatorOrgMember.role === "OWNER" || creatorOrgMember.role === "ADMIN");

    if (payload.orgRole || payload.branchRole === "BRANCH_MANAGER") {
      if (!isOrgAdminOrOwner) {
        throw new AppError(
          "Hanya OWNER atau ADMIN organisasi yang dapat membuat Admin atau Branch Manager",
          403,
        );
      }
    } else if (payload.branchRole === "CASHIER") {
      if (!payload.branchId) {
        throw new AppError("branchId wajib diisi untuk pembuatan Kasir", 400);
      }

      if (!isOrgAdminOrOwner) {
        const creatorBranchMember = await this.authRepo.checkBranchMemberRole(
          creatorUserId,
          payload.branchId,
        );

        if (
          !creatorBranchMember ||
          creatorBranchMember.role !== "BRANCH_MANAGER"
        ) {
          throw new AppError(
            "Anda tidak memiliki izin untuk menambahkan Kasir di cabang ini",
            403,
          );
        }
      }
    } else {
      throw new AppError(
        "Role member (orgRole atau branchRole) harus diisi",
        400,
      );
    }

    const existingUser = await this.authRepo.findUserByEmail(payload.email);
    if (existingUser) {
      throw new AppError("Email sudah terdaftar", 400);
    }

    const hashedPassword = await argon2.hash(payload.password);

    const newUser = await this.authRepo.createUserWithRoles({
      name: payload.name,
      email: payload.email,
      passwordHash: hashedPassword,
      organizationId: payload.organizationId,
      orgRole: payload.orgRole,
      branchId: payload.branchId,
      branchRole: payload.branchRole,
    });

    return {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
    };
  }

  async login(
    email: string,
    passwordInput: string,
    rememberMe: boolean = false,
  ) {
    const user = await this.authRepo.findUserByEmail(email);
    if (!user || !user.isActive) {
      throw new AppError("Email atau password salah", 401);
    }

    const isPasswordValid = await argon2.verify(user.password, passwordInput);
    if (!isPasswordValid) {
      throw new AppError("Email atau password salah", 401);
    }

    const payload = { id: user.id, email: user.email };

    const refreshExpiresIn = rememberMe
      ? "30d"
      : process.env.JWT_REFRESH_EXPIRES_IN || "7d";
    const accessExpiresIn = rememberMe
      ? "1d"
      : process.env.JWT_ACCESS_EXPIRES_IN ||
        process.env.JWT_EXPIRES_IN ||
        "15m";

    const accessToken = jwt.sign(payload, this.getAccessSecret(), {
      expiresIn: accessExpiresIn as any,
    });

    const refreshToken = jwt.sign(payload, this.getRefreshSecret(), {
      expiresIn: refreshExpiresIn as any,
    });

    const daysToExpire = rememberMe ? 30 : 7;
    const expiresAt = new Date(Date.now() + daysToExpire * 24 * 60 * 60 * 1000);

    await this.authRepo.saveRefreshToken(user.id, refreshToken, expiresAt);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        organizations: user.organizationMemberships,
        branches: user.branchMemberships,
      },
    };
  }

  async refreshAccessToken(refreshToken: string) {
    if (!refreshToken) {
      throw new AppError("Refresh token wajib dikirim", 400);
    }

    const tokenRecord = await this.authRepo.findRefreshToken(refreshToken);
    if (!tokenRecord || tokenRecord.revokedAt) {
      throw new AppError("Refresh token tidak valid atau telah dicabut", 401);
    }

    const now = new Date();
    if (now > tokenRecord.expiresAt) {
      await this.authRepo.deleteRefreshToken(refreshToken);
      throw new AppError(
        "Refresh token kedaluwarsa, silakan login kembali",
        401,
      );
    }

    let decoded: { id: string; email: string; iat: number; exp: number };
    try {
      decoded = jwt.verify(
        refreshToken,
        this.getRefreshSecret(),
      ) as typeof decoded;
    } catch {
      await this.authRepo.deleteRefreshToken(refreshToken);
      throw new AppError("Refresh token kedaluwarsa atau tidak valid", 401);
    }

    const accessToken = jwt.sign(
      { id: decoded.id, email: decoded.email },
      this.getAccessSecret(),
      {
        expiresIn: (process.env.JWT_ACCESS_EXPIRES_IN ||
          process.env.JWT_EXPIRES_IN ||
          "15m") as any,
      },
    );

    const ONE_DAY_MS = 24 * 60 * 60 * 1000;
    const timeRemaining = tokenRecord.expiresAt.getTime() - now.getTime();

    if (timeRemaining >= ONE_DAY_MS) {
      return {
        accessToken,
        refreshToken,
        isSlidingExtended: false,
        maxAgeMs: 0,
      };
    }

    const lifetimeSec = decoded.exp - decoded.iat;
    const newRefreshToken = jwt.sign(
      { id: decoded.id, email: decoded.email },
      this.getRefreshSecret(),
      { expiresIn: lifetimeSec },
    );
    const newExpiresAt = new Date(Date.now() + lifetimeSec * 1000);

    await this.authRepo.saveRefreshToken(
      decoded.id,
      newRefreshToken,
      newExpiresAt,
    );
    await this.authRepo.deleteRefreshToken(refreshToken);

    return {
      accessToken,
      refreshToken: newRefreshToken,
      isSlidingExtended: true,
      maxAgeMs: lifetimeSec * 1000,
    };
  }

  async logout(refreshToken?: string, accessToken?: string) {
    if (
      !refreshToken ||
      typeof refreshToken !== "string" ||
      refreshToken.trim() === ""
    ) {
      throw new AppError("Refresh token wajib dikirim untuk logout", 400);
    }

    await this.authRepo.deleteRefreshToken(refreshToken);

    if (accessToken) {
      try {
        const decoded = jwt.decode(accessToken) as { exp?: number };
        if (decoded && decoded.exp) {
          const currentTime = Math.floor(Date.now() / 1000);
          const ttl = decoded.exp - currentTime;

          if (ttl > 0) {
            await redis.set(`bl_${accessToken}`, "true", "EX", ttl);
          }
        }
      } catch (error) {
        console.error(
          "Gagal memasukkan access token ke blacklist Redis:",
          error,
        );
      }
    }

    return { message: "Logout berhasil" };
  }

  async changePassword(userId: string, oldPass: string, newPass: string) {
    const user = await this.authRepo.findUserById(userId);
    if (!user) {
      throw new AppError("User tidak ditemukan", 404);
    }

    const isOldPasswordValid = await argon2.verify(user.password, oldPass);
    if (!isOldPasswordValid) {
      throw new AppError("Password lama salah", 400);
    }

    const hashedNewPassword = await argon2.hash(newPass);
    await this.authRepo.updateUserPassword(userId, hashedNewPassword);
  }

  async forgotPassword(email: string) {
    const user = await this.authRepo.findUserByEmail(email);
    if (!user) {
      return null;
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    const expiry = new Date(Date.now() + 15 * 60 * 1000);

    await this.authRepo.saveResetToken(email, resetToken, expiry);

    return resetToken;
  }

  async resetPassword(token: string, newPass: string) {
    const user = await this.authRepo.findUserByResetToken(token);
    if (!user) {
      throw new AppError(
        "Token reset password tidak valid atau sudah kedaluwarsa",
        400,
      );
    }

    const hashedPassword = await argon2.hash(newPass);
    await this.authRepo.updateUserPassword(user.id, hashedPassword);
    await this.authRepo.clearResetToken(user.id);
  }
}
