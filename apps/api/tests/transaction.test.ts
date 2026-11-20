import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { redis } from "../src/lib/redis.js";
import { DiscountType } from "../src/generated/prisma/enums.js";
import {
  buildDateRangeFilter,
  calculateDiscountValue,
  roundMoney,
  toNumber,
} from "../src/services/transaction/transaction.helpers.js";
import {
  addPaymentSchema,
  createDiscountSchema,
  createRefundSchema,
  createTaxSchema,
  createTransactionSchema,
  createVoucherSchema,
  validateVoucherSchema,
} from "../src/schema/transaction.schema.js";

describe("Transaction Helpers", () => {
  it("rounds money to 2 decimal places", () => {
    assert.equal(roundMoney(10000.126), 10000.13);
    assert.equal(roundMoney(10000.124), 10000.12);
  });

  it("converts nullable numeric values safely", () => {
    assert.equal(toNumber(null), 0);
    assert.equal(toNumber(undefined), 0);
    assert.equal(toNumber("25000.5"), 25000.5);
  });

  it("calculates percentage discount with optional cap", () => {
    assert.equal(
      calculateDiscountValue(DiscountType.PERCENTAGE, 10, 100000),
      10000,
    );
    assert.equal(
      calculateDiscountValue(DiscountType.PERCENTAGE, 50, 100000, 20000),
      20000,
    );
  });

  it("clamps fixed discount to base amount", () => {
    assert.equal(
      calculateDiscountValue(DiscountType.FIXED_AMOUNT, 15000, 50000),
      15000,
    );
    assert.equal(
      calculateDiscountValue(DiscountType.FIXED_AMOUNT, 80000, 50000),
      50000,
    );
  });

  it("builds inclusive end-of-day date range filters for YYYY-MM-DD inputs", () => {
    assert.equal(buildDateRangeFilter(), undefined);
    const filter = buildDateRangeFilter("2026-11-01", "2026-11-20");
    assert.ok(filter?.gte instanceof Date);
    assert.ok(filter?.lte instanceof Date);
    assert.equal((filter.lte as Date).getHours(), 23);
    assert.equal((filter.lte as Date).getMinutes(), 59);
  });
});

describe("Transaction Joi Schemas", () => {
  const validProductId = "11111111-1111-4111-8111-111111111111";

  it("accepts valid checkout payload", () => {
    const { error } = createTransactionSchema.validate({
      items: [{ productId: validProductId, quantity: 2 }],
      payments: [{ method: "CASH", amount: 50000, status: "SUCCESS" }],
    });
    assert.equal(error, undefined);
  });

  it("rejects empty items or invalid payment method", () => {
    const emptyItems = createTransactionSchema.validate({ items: [] });
    assert.ok(emptyItems.error);

    const invalidMethod = addPaymentSchema.validate({
      method: "CRYPTO",
      amount: 10000,
    });
    assert.ok(invalidMethod.error);
  });

  it("validates refund and voucher payloads", () => {
    const validRefund = createRefundSchema.validate({
      amount: 15000,
      method: "QRIS",
      reason: "Salah pesanan",
    });
    assert.equal(validRefund.error, undefined);

    const zeroRefund = createRefundSchema.validate({
      amount: 0,
      method: "CASH",
    });
    assert.ok(zeroRefund.error);

    const validVoucherCheck = validateVoucherSchema.validate({
      code: "HEMAT10",
      subtotal: 50000,
    });
    assert.equal(validVoucherCheck.error, undefined);
  });

  it("validates discount, tax, and voucher creation payloads", () => {
    assert.equal(
      createDiscountSchema.validate({
        name: "Promo Weekend",
        type: "PERCENTAGE",
        value: 10,
      }).error,
      undefined,
    );

    assert.equal(
      createTaxSchema.validate({ name: "PPN", rate: 11 }).error,
      undefined,
    );
    assert.ok(createTaxSchema.validate({ name: "PPN", rate: 150 }).error);

    assert.equal(
      createVoucherSchema.validate({
        code: "HEMAT10",
        type: "FIXED_AMOUNT",
        value: 10000,
      }).error,
      undefined,
    );
  });
});

after(async () => {
  await redis.quit();
});
