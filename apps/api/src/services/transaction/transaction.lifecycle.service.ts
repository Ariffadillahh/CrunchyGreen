import { prisma } from "../../lib/prisma.js";
import {
  PaymentStatus,
  Prisma,
  RefundStatus,
  TransactionStatus,
} from "@crunchygreen/database";
import { AppError } from "../../middlewares/errorHandlerMiddleware.js";
import * as transactionRepo from "../../repositories/transaction.repository.js";
import {
  CancelTransactionDTO,
  CreateRefundDTO,
  UpdateRefundStatusDTO,
} from "../../schema/transaction.schema.js";
import {
  TransactionUserContext,
  generateRefundNumber,
  invalidateProductCache,
  resolveBranchId,
  resolveUserAccess,
  roundMoney,
  toNumber,
} from "./transaction.helpers.js";
import { publishBranchEvent, publishOrgEvent } from "../../lib/mqtt.js";

export const cancelTransaction = async (
  user: TransactionUserContext | undefined,
  id: string,
  dto: CancelTransactionDTO,
) => {
  const access = await resolveUserAccess(user);
  const organizationId = access.organizationId;
  const existing = await transactionRepo.findTransactionById(
    organizationId,
    id,
  );

  if (!existing) {
    throw new AppError("Transaksi tidak ditemukan", 404);
  }

  await resolveBranchId(access, existing.branchId);

  if (existing.status === TransactionStatus.CANCELLED) {
    throw new AppError("Transaksi sudah dibatalkan sebelumnya", 400);
  }

  if (
    existing.status === TransactionStatus.REFUNDED ||
    existing.status === TransactionStatus.PARTIALLY_REFUNDED
  ) {
    throw new AppError(
      "Transaksi yang sudah direfund tidak dapat di-void",
      400,
    );
  }

  const hasActiveRefund = existing.refunds.some(
    (r) =>
      r.status === RefundStatus.APPROVED || r.status === RefundStatus.COMPLETED,
  );
  if (hasActiveRefund) {
    throw new AppError(
      "Transaksi yang memiliki refund disetujui/selesai tidak dapat di-void",
      400,
    );
  }

  const shouldRestoreStock = dto.restoreStock !== false;
  const now = new Date();
  const reasonNote = dto.reason?.trim()
    ? `[VOID] ${dto.reason.trim()}`
    : "[VOID] Transaksi dibatalkan";
  const mergedNotes = existing.notes
    ? `${existing.notes}\n${reasonNote}`
    : reasonNote;

  const cancelled = await prisma.$transaction(async (tx) => {
    if (shouldRestoreStock) {
      for (const item of existing.items) {
        if (!item.productId) continue;
        await tx.branchProduct.updateMany({
          where: {
            branchId: existing.branchId,
            productId: item.productId,
          },
          data: {
            stock: { increment: item.quantity },
          },
        });
      }
    }

    if (existing.voucherId) {
      await tx.voucher.updateMany({
        where: {
          id: existing.voucherId,
          usedCount: { gt: 0 },
        },
        data: {
          usedCount: { decrement: 1 },
        },
      });
    }

    await tx.payment.updateMany({
      where: {
        transactionId: existing.id,
        status: PaymentStatus.PENDING,
      },
      data: {
        status: PaymentStatus.FAILED,
      },
    });

    return tx.transaction.update({
      where: { id: existing.id },
      data: {
        status: TransactionStatus.CANCELLED,
        cancelledAt: now,
        notes: mergedNotes,
      },
      include: transactionRepo.transactionDetailInclude,
    });
  });

  await invalidateProductCache(organizationId);
  return cancelled;
};

const syncTransactionRefundState = async (
  tx: Prisma.TransactionClient,
  transactionId: string,
  totalAmount: number,
) => {
  const completedRefunds = await tx.refund.findMany({
    where: {
      transactionId,
      status: RefundStatus.COMPLETED,
    },
    select: { amount: true },
  });

  const totalRefunded = completedRefunds.reduce(
    (sum, r) => roundMoney(sum + toNumber(r.amount)),
    0,
  );

  if (totalRefunded <= 0) return;

  const isFullRefund = totalRefunded >= totalAmount;

  await tx.transaction.update({
    where: { id: transactionId },
    data: {
      status: isFullRefund
        ? TransactionStatus.REFUNDED
        : TransactionStatus.PARTIALLY_REFUNDED,
    },
  });

  await tx.payment.updateMany({
    where: {
      transactionId,
      status: {
        in: [PaymentStatus.SUCCESS, PaymentStatus.PARTIALLY_REFUNDED],
      },
    },
    data: {
      status: isFullRefund
        ? PaymentStatus.REFUNDED
        : PaymentStatus.PARTIALLY_REFUNDED,
    },
  });
};

export const createRefund = async (
  user: TransactionUserContext | undefined,
  transactionId: string,
  dto: CreateRefundDTO,
) => {
  const access = await resolveUserAccess(user);
  const existing = await transactionRepo.findTransactionById(
    access.organizationId,
    transactionId,
  );

  if (!existing) {
    throw new AppError("Transaksi tidak ditemukan", 404);
  }

  await resolveBranchId(access, existing.branchId);

  if (
    existing.status !== TransactionStatus.COMPLETED &&
    existing.status !== TransactionStatus.PARTIALLY_REFUNDED
  ) {
    throw new AppError(
      "Refund hanya dapat dibuat untuk transaksi COMPLETED atau PARTIALLY_REFUNDED",
      400,
    );
  }

  const totalAmount = toNumber(existing.totalAmount);
  const reservedRefundAmount = existing.refunds
    .filter((r) => r.status !== RefundStatus.REJECTED)
    .reduce((sum, r) => roundMoney(sum + toNumber(r.amount)), 0);

  const maxRefundable = roundMoney(
    Math.max(0, totalAmount - reservedRefundAmount),
  );
  const requestedAmount = roundMoney(dto.amount);

  if (requestedAmount > maxRefundable) {
    throw new AppError(
      `Nominal refund melebihi batas yang dapat direfund (maksimal Rp ${maxRefundable.toLocaleString("id-ID")})`,
      400,
    );
  }

  const canAutoComplete = Boolean(dto.autoComplete) && access.isManagerOrHigher;
  const now = new Date();

  const result = await prisma.$transaction(async (tx) => {
    const refundNumber = await generateRefundNumber(tx, existing.branch.code);

    const refund = await tx.refund.create({
      data: {
        transactionId: existing.id,
        refundNumber,
        amount: requestedAmount,
        method: dto.method,
        status: canAutoComplete ? RefundStatus.COMPLETED : RefundStatus.PENDING,
        reason: dto.reason?.trim() || null,
        processedAt: canAutoComplete ? now : null,
      },
    });

    if (canAutoComplete) {
      await syncTransactionRefundState(tx, existing.id, totalAmount);
    }

    const updatedTransaction = await tx.transaction.findUnique({
      where: { id: existing.id },
      include: transactionRepo.transactionDetailInclude,
    });

    return {
      refund,
      transaction: updatedTransaction,
    };
  });

  const refundNotifPayload = {
    event: "REFUND_CREATED",
    data: {
      id: `refund:${result.refund.id}`,
      branchId: existing.branchId,
      branchName: existing.branch.name,
      transactionId: existing.id,
      refundId: result.refund.id,
      refundNumber: result.refund.refundNumber,
      amount: requestedAmount,
      method: result.refund.method,
      status: result.refund.status,
      reason: result.refund.reason,
      createdAt: result.refund.createdAt,
    },
  };

  await publishBranchEvent(
    existing.branchId,
    "notifications",
    refundNotifPayload,
  );

  await publishOrgEvent(
    access.organizationId,
    "notifications",
    refundNotifPayload,
  );

  return result;
};

export const updateRefundStatus = async (
  user: TransactionUserContext | undefined,
  refundId: string,
  dto: UpdateRefundStatusDTO,
) => {
  const access = await resolveUserAccess(user);
  if (!access.isManagerOrHigher) {
    throw new AppError(
      "Hanya Owner, Admin, atau Branch Manager yang dapat memproses status refund",
      403,
    );
  }

  const existingRefund = await transactionRepo.findRefundById(
    access.organizationId,
    refundId,
  );

  if (!existingRefund) {
    throw new AppError("Data refund tidak ditemukan", 404);
  }

  await resolveBranchId(access, existingRefund.transaction.branchId);

  if (
    existingRefund.status === RefundStatus.COMPLETED ||
    existingRefund.status === RefundStatus.REJECTED
  ) {
    throw new AppError(
      `Refund yang sudah berstatus ${existingRefund.status} tidak dapat diubah`,
      400,
    );
  }

  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const updatedRefund = await tx.refund.update({
      where: { id: existingRefund.id },
      data: {
        status: dto.status,
        ...(dto.reason?.trim() && { reason: dto.reason.trim() }),
        ...(dto.status === RefundStatus.COMPLETED && { processedAt: now }),
      },
    });

    if (dto.status === RefundStatus.COMPLETED) {
      await syncTransactionRefundState(
        tx,
        existingRefund.transactionId,
        toNumber(existingRefund.transaction.totalAmount),
      );
    }

    const updatedTransaction = await tx.transaction.findUnique({
      where: { id: existingRefund.transactionId },
      include: transactionRepo.transactionDetailInclude,
    });

    return {
      refund: updatedRefund,
      transaction: updatedTransaction,
    };
  });
};
