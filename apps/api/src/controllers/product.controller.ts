import { Response, NextFunction } from "express";
import { AuthenticatedRequest } from "../middlewares/authMiddleware.js";
import * as productService from "../services/product.service.js";
import { GetProductsQueryDTO } from "../schema/product.schema.js";

export const createProduct = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await productService.createProduct(
      req.user,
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
    const result = await productService.getProducts(req.user, query);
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
      req.user,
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
      req.user,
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
      req.user,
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
      req.user,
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
      req.user,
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
      req.user,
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
      req.user,
      req.params.productId as string,
      req.body.branches,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const deleteProduct = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const deleted = await productService.deleteProduct(
      req.user,
      req.params.id as string,
    );
    res.json({
      success: true,
      message: "Produk berhasil dihapus",
      data: deleted,
    });
  } catch (err) {
    next(err);
  }
};

export const updateBranchProductStock = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { branchId, productId } = req.params;
    const result = await productService.updateBranchProductStock(
      req.user,
      branchId as string,
      productId as string,
      req.body,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const createStockTransfer = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await productService.createStockTransfer(req.user, req.body);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const getStockTransfers = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await productService.getStockTransfers(req.user);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const createProductsBulk = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const files = (req.files as Express.Multer.File[]) ?? [];
    const result = await productService.createProductsBulk(
      req.user,
      req.body.products,
      files,
    );
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};
