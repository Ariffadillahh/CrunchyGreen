import { Request, Response, NextFunction } from "express";
import Joi from "joi";
import * as categoryService from "../services/category.service.js";
import * as schema from "../schema/category.schema.js";

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    organizationId: string;
    branchId?: string;
    role: string;
  };
}

const validate = <T>(joiSchema: Joi.ObjectSchema<T>, payload: unknown): T => {
  const { error, value } = joiSchema.validate(payload, {
    abortEarly: false,
    stripUnknown: true,
  });
  if (error) {
    const err = new Error(
      error.details.map((d) => d.message).join(", "),
    ) as Error & {
      statusCode?: number;
    };
    err.statusCode = 400;
    throw err;
  }
  return value;
};

export const createCategory = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const data = validate(schema.createCategorySchema, req.body);
    const result = await categoryService.createCategory(
      req.user!.organizationId,
      data,
    );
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
    const query = validate(schema.getCategoriesQuerySchema, req.query);
    const result = await categoryService.getCategories(
      req.user!.organizationId,
      query,
    );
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
    const result = await categoryService.getCategoryById(
      req.user!.organizationId,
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
    const data = validate(schema.updateCategorySchema, req.body);
    const result = await categoryService.updateCategory(
      req.user!.organizationId,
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
    await categoryService.deleteCategory(
      req.user!.organizationId,
      req.params.id as string,
    );
    res.json({ success: true, message: "Kategori berhasil dihapus" });
  } catch (err) {
    next(err);
  }
};
