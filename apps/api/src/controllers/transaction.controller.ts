import { Response, NextFunction } from "express";
import { AuthenticatedRequest } from "../middlewares/authMiddleware.js";
import * as transactionService from "../services/transaction.service.js";
import {
  GetSalesReportQueryDTO,
  GetTransactionsQueryDTO,
} from "../schema/transaction.schema.js";

export const getPosOptions = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.getPosOptions(req.user);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const validateVoucher = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.validateVoucher(req.user, req.body);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const createTransaction = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.createTransaction(
      req.user,
      req.body,
    );
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const getTransactions = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const query = req.query as unknown as GetTransactionsQueryDTO;
    const result = await transactionService.getTransactions(req.user, query);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const getSalesReport = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const query = req.query as unknown as GetSalesReportQueryDTO;
    const result = await transactionService.getSalesReport(req.user, query);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const getTransactionDetail = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.getTransactionDetail(
      req.user,
      req.params.id as string,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const getTransactionReceipt = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.getTransactionReceipt(
      req.user,
      req.params.id as string,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const addPayment = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.addPayment(
      req.user,
      req.params.id as string,
      req.body,
    );
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const updatePaymentStatus = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.updatePaymentStatus(
      req.user,
      req.params.id as string,
      req.params.paymentId as string,
      req.body,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const cancelTransaction = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.cancelTransaction(
      req.user,
      req.params.id as string,
      req.body || {},
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const createRefund = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.createRefund(
      req.user,
      req.params.id as string,
      req.body,
    );
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const updateRefundStatus = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.updateRefundStatus(
      req.user,
      req.params.refundId as string,
      req.body,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};
