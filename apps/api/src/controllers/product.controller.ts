import { Request, Response, NextFunction } from "express";
import * as productService from "../services/product.service.js";
import { GetProductsQueryDTO } from "../schema/product.schema.js";

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    organizationId: string;
    branchId?: string;
    role: string;
  };
}

export const createProduct = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await productService.createProduct(
      req.user!.organizationId,
      req.body,
      req.file,
    );
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const getProducts = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const query = req.query as unknown as GetProductsQueryDTO;
    const result = await productService.getProducts(
      req.user!.organizationId,
      query,
    );
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const getProductDetail = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await productService.getProductDetail(
      req.user!.organizationId,
      req.params.identifier as string,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const updateProduct = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await productService.updateProduct(
      req.user!.organizationId,
      req.params.id as string,
      req.body,
      req.file,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const updateProductImage = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await productService.updateProductImage(
      req.user!.organizationId,
      req.params.id as string,
      req.file,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const deleteProductImage = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await productService.deleteProductImage(
      req.user!.organizationId,
      req.params.id as string,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const updateProductStatus = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await productService.updateProductStatus(
      req.user!.organizationId,
      req.params.id as string,
      req.body.status,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const setBranchProductPricing = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { branchId, productId } = req.params;
    const result = await productService.setBranchProductPricing(
      req.user!.organizationId,
      branchId as string,
      productId as string,
      req.body,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const bulkSetBranchPricing = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await productService.bulkSetBranchProductPricing(
      req.user!.organizationId,
      req.params.productId as string,
      req.body.branches,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};
