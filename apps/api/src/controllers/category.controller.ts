import { Response, NextFunction } from "express";
import Joi from "joi";
import { prisma } from "../lib/prisma.js";
import { AuthenticatedRequest } from "../middlewares/authMiddleware.js";
import { AppError } from "../middlewares/errorHandlerMiddleware.js";
import * as categoryService from "../services/category.service.js";
import * as schema from "../schema/category.schema.js";

const resolveOrganizationId = async (
  req: AuthenticatedRequest,
): Promise<string> => {
  if (req.user?.activeOrganizationId) {
    return req.user.activeOrganizationId;
  }

  if (req.user?.activeBranchId) {
    const branch = await prisma.branch.findUnique({
      where: { id: req.user.activeBranchId },
      select: { organizationId: true },
    });
    if (branch?.organizationId) return branch.organizationId;
  }

  if (req.user?.id) {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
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

    const orgId =
      user?.organizationMemberships[0]?.organizationId ||
      user?.branchMemberships[0]?.branch?.organizationId;

    if (orgId) return orgId;
  }

  throw new AppError("Organization ID tidak ditemukan pada sesi pengguna", 401);
};

const validate = <T>(joiSchema: Joi.ObjectSchema<T>, payload: unknown): T => {
  const { error, value } = joiSchema.validate(payload, {
    abortEarly: false,
    stripUnknown: true,
  });
  if (error) {
    throw new AppError(error.details.map((d) => d.message).join(", "), 400);
  }
  return value;
};

export const createCategory = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const organizationId = await resolveOrganizationId(req);
    const data = validate(schema.createCategorySchema, req.body);
    const result = await categoryService.createCategory(organizationId, data);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const getCategories = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const organizationId = await resolveOrganizationId(req);
    const query = validate(schema.getCategoriesQuerySchema, req.query);
    const result = await categoryService.getCategories(organizationId, query);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const getCategoryDetail = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const organizationId = await resolveOrganizationId(req);
    const result = await categoryService.getCategoryById(
      organizationId,
      req.params.id as string,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const updateCategory = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const organizationId = await resolveOrganizationId(req);
    const data = validate(schema.updateCategorySchema, req.body);
    const result = await categoryService.updateCategory(
      organizationId,
      req.params.id as string,
      data,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const deleteCategory = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const organizationId = await resolveOrganizationId(req);
    await categoryService.deleteCategory(
      organizationId,
      req.params.id as string,
    );
    res.json({ success: true, message: "Kategori berhasil dihapus" });
  } catch (err) {
    next(err);
  }
};
