import { prisma } from "../../lib/prisma.js";
import {
  PaymentMethod,
  PaymentStatus,
  TransactionStatus,
} from "../../generated/prisma/client.js";
import { AppError } from "../../middlewares/errorHandlerMiddleware.js";
import * as transactionRepo from "../../repositories/transaction.repository.js";
import {
  AddPaymentDTO,
  UpdatePaymentStatusDTO,
} from "../../schema/transaction.schema.js";
import {
  TransactionUserContext,
  resolveBranchId,
  resolveOrganizationId,
  roundMoney,
  toNumber,
} from "./transaction.helpers.js";

export const addPayment = async (
  user: TransactionUserContext | undefined,
  transactionId: string,
  dto: AddPaymentDTO,
) => {
  const organizationId = await resolveOrganizationId(user);
  const existing = await transactionRepo.findTransactionById(
    organizationId,
    transactionId,
  );

  if (!existing) {
    throw new AppError("Transaksi tidak ditemukan", 404);
  }

  await resolveBranchId(user, organizationId, existing.branchId);

  if (existing.status !== TransactionStatus.PENDING) {
    throw new AppError(
      `Pembayaran tidak dapat ditambahkan ke transaksi berstatus ${existing.status}`,
      400,
    );
  }

  const totalAmount = toNumber(existing.totalAmount);
  const currentPaid = existing.payments
    .filter((p) => p.status === PaymentStatus.SUCCESS)
    .reduce((sum, p) => roundMoney(sum + toNumber(p.amount)), 0);

  const remaining = roundMoney(Math.max(0, totalAmount - currentPaid));
  const incomingAmount = roundMoney(dto.amount);
  const nextStatus = dto.status ?? PaymentStatus.SUCCESS;

  if (dto.method !== PaymentMethod.CASH && incomingAmount > remaining) {
    throw new AppError(
      `Nominal pembayaran non-tunai melebihi sisa tagihan (Rp ${remaining.toLocaleString("id-ID")})`,
      400,
    );
  }

  const now = new Date();

  return prisma.$transaction(async (tx) => {
    await tx.payment.create({
      data: {
        transactionId: existing.id,
        method: dto.method,
        status: nextStatus,
        amount: incomingAmount,
        reference: dto.reference?.trim() || null,
        paidAt: nextStatus === PaymentStatus.SUCCESS ? now : null,
      },
    });

    const newPaidAmount =
      nextStatus === PaymentStatus.SUCCESS
        ? roundMoney(currentPaid + incomingAmount)
        : currentPaid;
    const isCompleted = newPaidAmount >= totalAmount;
    const changeAmount = isCompleted
      ? roundMoney(Math.max(0, newPaidAmount - totalAmount))
      : 0;

    return tx.transaction.update({
      where: { id: existing.id },
      data: {
        paidAmount: newPaidAmount,
        changeAmount,
        status: isCompleted
          ? TransactionStatus.COMPLETED
          : TransactionStatus.PENDING,
        completedAt: isCompleted ? now : null,
      },
      include: transactionRepo.transactionDetailInclude,
    });
  });
};

export const updatePaymentStatus = async (
  user: TransactionUserContext | undefined,
  transactionId: string,
  paymentId: string,
  dto: UpdatePaymentStatusDTO,
) => {
  const organizationId = await resolveOrganizationId(user);
  const existing = await transactionRepo.findTransactionById(
    organizationId,
    transactionId,
  );

  if (!existing) {
    throw new AppError("Transaksi tidak ditemukan", 404);
  }

  await resolveBranchId(user, organizationId, existing.branchId);

  if (existing.status === TransactionStatus.CANCELLED) {
    throw new AppError(
      "Status pembayaran tidak dapat diubah pada transaksi yang dibatalkan",
      400,
    );
  }

  const targetPayment = existing.payments.find((p) => p.id === paymentId);
  if (!targetPayment) {
    throw new AppError("Data pembayaran tidak ditemukan", 404);
  }

  if (
    targetPayment.status === PaymentStatus.REFUNDED ||
    targetPayment.status === PaymentStatus.PARTIALLY_REFUNDED
  ) {
    throw new AppError("Pembayaran yang sudah direfund tidak dapat diubah", 400);
  }

  const now = new Date();

  return prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: paymentId },
      data: {
        status: dto.status,
        ...(dto.reference !== undefined && {
          reference: dto.reference?.trim() || null,
        }),
        paidAt:
          dto.status === PaymentStatus.SUCCESS
            ? targetPayment.paidAt || now
            : null,
      },
    });

    const updatedPayments = await tx.payment.findMany({
      where: { transactionId: existing.id },
    });

    const totalAmount = toNumber(existing.totalAmount);
    const paidAmount = updatedPayments
      .filter((p) => p.status === PaymentStatus.SUCCESS)
      .reduce((sum, p) => roundMoney(sum + toNumber(p.amount)), 0);

    const isCompleted = paidAmount >= totalAmount;
    const changeAmount = isCompleted
      ? roundMoney(Math.max(0, paidAmount - totalAmount))
      : 0;

    return tx.transaction.update({
      where: { id: existing.id },
      data: {
        paidAmount,
        changeAmount,
        status: isCompleted
          ? TransactionStatus.COMPLETED
          : TransactionStatus.PENDING,
        completedAt: isCompleted ? existing.completedAt || now : null,
      },
      include: transactionRepo.transactionDetailInclude,
    });
  });
};
