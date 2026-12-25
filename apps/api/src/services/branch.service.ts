import { redis } from "../lib/redis.js";
import * as branchRepo from "../repositories/branch.repository.js";
import { AppError } from "../middlewares/errorHandlerMiddleware.js";
import { CreateBranchDTO, UpdateBranchDTO } from "../schema/branch.schema.js";

const CACHE_TTL = 3600;

export interface BranchUserContext {
  id: string;
  activeOrganizationId?: string;
  activeBranchId?: string;
}

const resolveOrganizationId = async (
  user?: BranchUserContext,
): Promise<string> => {
  if (user?.activeOrganizationId) {
    return user.activeOrganizationId;
  }

  if (user?.activeBranchId) {
    const orgId = await branchRepo.findOrganizationIdByBranchId(
      user.activeBranchId,
    );
    if (orgId) return orgId;
  }

  if (user?.id) {
    const orgId = await branchRepo.findOrganizationIdByUserId(user.id);
    if (orgId) return orgId;
  }

  throw new AppError("Organization ID tidak ditemukan pada sesi pengguna", 401);
};

const invalidateBranchCache = async (organizationId: string): Promise<void> => {
  try {
    const [branchKeys, productKeys] = await Promise.all([
      redis.keys(`org:${organizationId}:branches*`),
      redis.keys(`org:${organizationId}:products*`),
    ]);
    const allKeys = [...branchKeys, ...productKeys];
    if (allKeys.length > 0) {
      await redis.del(...allKeys);
    }
  } catch (err) {
    console.warn(
      "[BranchService] Gagal invalidate cache Redis (mungkin penuh/down), dilewati:",
      err instanceof Error ? err.message : err,
    );
  }
};

export const getBranches = async (
  user: BranchUserContext | undefined,
  includeInactive = true,
) => {
  const organizationId = await resolveOrganizationId(user);
  const cacheKey = `org:${organizationId}:branches:list:${includeInactive ? "all" : "active"}`;

  try {
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch (err) {
    console.warn(
      `[BranchService] Redis GET gagal (${cacheKey}), fallback ke DB:`,
      err instanceof Error ? err.message : err,
    );
  }

  const branches = await branchRepo.findBranchesByOrganization(
    organizationId,
    includeInactive,
  );

  try {
    await redis.set(cacheKey, JSON.stringify(branches), "EX", CACHE_TTL);
  } catch {
    // abaikan jika Redis penuh/down
  }

  return branches;
};

export const getBranchById = async (
  user: BranchUserContext | undefined,
  branchId: string,
) => {
  const organizationId = await resolveOrganizationId(user);
  const cacheKey = `org:${organizationId}:branches:detail:${branchId}`;

  try {
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch (err) {
    console.warn(
      `[BranchService] Redis GET gagal (${cacheKey}), fallback ke DB:`,
      err instanceof Error ? err.message : err,
    );
  }

  const branch = await branchRepo.findBranchById(organizationId, branchId);
  if (!branch) throw new AppError("Cabang tidak ditemukan", 404);

  try {
    await redis.set(cacheKey, JSON.stringify(branch), "EX", CACHE_TTL);
  } catch {
    // abaikan jika Redis penuh/down
  }

  return branch;
};

export const createBranch = async (
  user: BranchUserContext | undefined,
  payload: CreateBranchDTO,
) => {
  const organizationId = await resolveOrganizationId(user);
  const normalizedCode = payload.code.trim().toUpperCase();

  const existingCode = await branchRepo.findBranchByCode(
    organizationId,
    normalizedCode,
  );
  if (existingCode) {
    throw new AppError(`Kode cabang '${normalizedCode}' sudah digunakan`, 409);
  }

  const created = await branchRepo.createBranch(organizationId, {
    ...payload,
    code: normalizedCode,
    address: payload.address?.trim() || null,
    phone: payload.phone?.trim() || null,
  });

  await invalidateBranchCache(organizationId);
  return created;
};

export const updateBranch = async (
  user: BranchUserContext | undefined,
  branchId: string,
  payload: UpdateBranchDTO,
) => {
  const organizationId = await resolveOrganizationId(user);

  if (Object.keys(payload).length === 0) {
    throw new AppError("Tidak ada data cabang yang diubah", 400);
  }

  const existing = await branchRepo.findBranchById(organizationId, branchId);
  if (!existing) throw new AppError("Cabang tidak ditemukan", 404);

  let normalizedCode: string | undefined;
  if (payload.code !== undefined) {
    normalizedCode = payload.code.trim().toUpperCase();
    if (normalizedCode !== existing.code) {
      const conflict = await branchRepo.findBranchByCode(
        organizationId,
        normalizedCode,
      );
      if (conflict) {
        throw new AppError(
          `Kode cabang '${normalizedCode}' sudah digunakan`,
          409,
        );
      }
    }
  }

  const updated = await branchRepo.updateBranch(branchId, {
    ...payload,
    ...(normalizedCode !== undefined && { code: normalizedCode }),
    ...(payload.address !== undefined && {
      address: payload.address?.trim() || null,
    }),
    ...(payload.phone !== undefined && {
      phone: payload.phone?.trim() || null,
    }),
  });

  await invalidateBranchCache(organizationId);
  return updated;
};

export const deleteBranch = async (
  user: BranchUserContext | undefined,
  branchId: string,
) => {
  const organizationId = await resolveOrganizationId(user);

  const existing = await branchRepo.findBranchById(organizationId, branchId);
  if (!existing) throw new AppError("Cabang tidak ditemukan", 404);

  await branchRepo.deleteBranch(branchId);
  await invalidateBranchCache(organizationId);
};
