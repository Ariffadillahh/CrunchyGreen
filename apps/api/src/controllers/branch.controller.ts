import { Response, NextFunction } from "express";
import { AuthenticatedRequest } from "../middlewares/authMiddleware.js";
import * as branchService from "../services/branch.service.js";

export const getBranches = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const includeInactive = req.query.includeInactive !== "false";
    const result = await branchService.getBranches(req.user, includeInactive);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const getBranchById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await branchService.getBranchById(
      req.user,
      req.params.id as string,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const createBranch = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await branchService.createBranch(req.user, req.body);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const updateBranch = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await branchService.updateBranch(
      req.user,
      req.params.id as string,
      req.body,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const deleteBranch = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    await branchService.deleteBranch(req.user, req.params.id as string);
    res.json({ success: true, message: "Cabang berhasil dihapus" });
  } catch (err) {
    next(err);
  }
};
