import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateVipProgress,
  parseUsdtAmountCents,
  sumPaidUsdtInvestmentCents,
} from "./vip-progress";

function personalPurchase(
  id: number,
  price: string,
  productType = "stability",
  overrides: Record<string, unknown> = {},
) {
  const snapshot = {
    id,
    productType,
    price,
    currency: "USDT",
    isFree: false,
  };
  return {
    id,
    productId: id,
    assignedByAdmin: false,
    productSnapshot: snapshot,
    product: snapshot,
    ...overrides,
  };
}

test("VIP rank progression remains reset while paid purchase totals stay available", () => {
  const progress = calculateVipProgress([
    personalPurchase(1, "19.50", "stability"),
    personalPurchase(2, "0.50", "activity", { vipLevelAwarded: 4 }),
    personalPurchase(3, "20.00", "vip"),
  ]);

  assert.equal(progress.level, 0);
  assert.equal(progress.totalInvestmentUsdt, 40);
  assert.equal(progress.progressPercent, 0);
  assert.equal(progress.nextLevel, null);
  assert.equal(progress.nextThresholdUsdt, null);
  assert.equal(progress.amountRemainingUsdt, null);
});

test("free, admin-assigned, and non-USDT purchases do not count", () => {
  const progress = calculateVipProgress([
    personalPurchase(1, "100", "stability", {
      productSnapshot: {
        productType: "stability",
        price: "100",
        currency: "USDT",
        isFree: true,
      },
    }),
    personalPurchase(2, "100", "stability", { assignedByAdmin: true }),
    personalPurchase(3, "100", "stability", {
      productSnapshot: {
        productType: "stability",
        price: "100",
        currency: "XOF",
        isFree: false,
      },
    }),
  ]);

  assert.equal(progress.level, 0);
  assert.equal(progress.totalInvestmentUsdt, 0);
});

test("leader salary totals historical paid USDT snapshots and keeps ended purchases", () => {
  const totalCents = sumPaidUsdtInvestmentCents([
    personalPurchase(1, "2500.00", "stability", { isActive: false }),
    personalPurchase(2, "1500.00", "wellness"),
    personalPurchase(3, "900.00", "stability", { assignedByAdmin: true }),
    personalPurchase(4, "800.00", "stability", {
      productSnapshot: {
        productType: "stability",
        price: "800.00",
        currency: "XOF",
        isFree: false,
      },
    }),
    {
      productSnapshot: null,
      assignedByAdmin: false,
      product: { price: "100.00", currency: "USDT", isFree: false },
    },
  ]);

  assert.equal(totalCents, 410_000);
});

test("USDT amount parsing retains cent precision", () => {
  assert.equal(parseUsdtAmountCents("13.25"), 1325);
  assert.equal(parseUsdtAmountCents("0"), 0);
  assert.equal(parseUsdtAmountCents("-0.01"), null);
  assert.equal(parseUsdtAmountCents("1.001"), null);
});
