import { Response, NextFunction } from "express";
import { AuthenticatedRequest } from "../middlewares/authMiddleware.js";
import * as transactionService from "../services/transaction.service.js";
import {
  GetRefundsQueryDTO,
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

export const getRefunds = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const query = req.query as unknown as GetRefundsQueryDTO;
    const result = await transactionService.getRefunds(req.user, query);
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

export const getPromotions = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.getPromotions(req.user);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const createDiscount = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.createDiscount(req.user, req.body);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const updateDiscount = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.updateDiscount(
      req.user,
      req.params.discountId as string,
      req.body,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const deleteDiscount = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    await transactionService.deleteDiscount(
      req.user,
      req.params.discountId as string,
    );
    res.json({ success: true, message: "Diskon berhasil dihapus" });
  } catch (err) {
    next(err);
  }
};

export const createTax = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.createTax(req.user, req.body);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const updateTax = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.updateTax(
      req.user,
      req.params.taxId as string,
      req.body,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const deleteTax = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    await transactionService.deleteTax(req.user, req.params.taxId as string);
    res.json({ success: true, message: "Pajak berhasil dihapus" });
  } catch (err) {
    next(err);
  }
};

export const createVoucher = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.createVoucher(req.user, req.body);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const updateVoucher = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.updateVoucher(
      req.user,
      req.params.voucherId as string,
      req.body,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const deleteVoucher = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    await transactionService.deleteVoucher(
      req.user,
      req.params.voucherId as string,
    );
    res.json({ success: true, message: "Voucher berhasil dihapus" });
  } catch (err) {
    next(err);
  }
};

export const createSalesChannel = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.createSalesChannel(
      req.user,
      req.body,
    );
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const updateSalesChannel = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.updateSalesChannel(
      req.user,
      req.params.channelId as string,
      req.body,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const deleteSalesChannel = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    await transactionService.deleteSalesChannel(
      req.user,
      req.params.channelId as string,
    );
    res.json({ success: true, message: "Channel penjualan berhasil dihapus" });
  } catch (err) {
    next(err);
  }
};

export const bulkCreateTransactions = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await transactionService.bulkCreateTransactions(
      req.user,
      req.body,
    );
    res.status(201).json({
      success: true,
      message: `${result.totalCreated} transaksi berhasil dibuat`,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};
