import assert from "node:assert/strict";
import test from "node:test";
import { calculateProductEarningsSettlement, getUnpaidProductEarnings } from "./product-earnings";

test("Explore credits each completed 24-hour period without waiting for cycle end", () => {
  const result = calculateProductEarningsSettlement({
    productType: "stability",
    dailyEarnings: 1.25,
    cyclesToAccrue: 1,
    previousTotal: 0,
    previousPending: 0,
    cycleCompleted: false,
    collectAtEnd: false,
  });

  assert.deepEqual(result, {
    accrued: 1.25,
    totalEarned: 1.25,
    pendingEarnings: 0,
    payout: 1.25,
    isExplore: true,
    isDaily: true,
  });
});

test("active Explore catches up unpaid 24-hour gains once, including old pending amounts", () => {
  const result = calculateProductEarningsSettlement({
    productType: "stability",
    dailyEarnings: 0.5,
    cyclesToAccrue: 2,
    previousTotal: 1.5,
    previousPending: 1.5,
    cycleCompleted: false,
    collectAtEnd: false,
  });

  assert.deepEqual(result, {
    accrued: 1,
    totalEarned: 2.5,
    pendingEarnings: 0,
    payout: 2.5,
    isExplore: true,
    isDaily: true,
  });
});

test("active Explore releases previously accrued gains even before another 24 hours pass", () => {
  const result = calculateProductEarningsSettlement({
    productType: "stability",
    dailyEarnings: 0.5,
    cyclesToAccrue: 0,
    previousTotal: 2,
    previousPending: 2,
    cycleCompleted: false,
    collectAtEnd: false,
  });

  assert.equal(result.payout, 2);
  assert.equal(result.pendingEarnings, 0);
});

test("new purchases of every product type pay after each full 24-hour period", () => {
  for (const productType of ["stability", "wellness", "activity", "vip"]) {
    const result = calculateProductEarningsSettlement({
      productType,
      earningsMode: "daily_24h",
      dailyEarnings: 1.25,
      cyclesToAccrue: 1,
      previousTotal: 0,
      previousPending: 0,
      cycleCompleted: false,
      collectAtEnd: true,
    });

    assert.equal(result.payout, 1.25, `${productType} payout`);
    assert.equal(result.pendingEarnings, 0, `${productType} pending earnings`);
    assert.equal(result.isDaily, true, `${productType} schedule`);
  }
});

test("new collectible purchases accumulate completed 24-hour gains without automatic payout", () => {
  const result = calculateProductEarningsSettlement({
    productType: "wellness",
    earningsMode: "daily_collectible_24h",
    dailyEarnings: 1.25,
    cyclesToAccrue: 3,
    previousTotal: 2.5,
    previousPending: 1.25,
    cycleCompleted: false,
    collectAtEnd: true,
  });

  assert.deepEqual(result, {
    accrued: 3.75,
    totalEarned: 6.25,
    pendingEarnings: 5,
    payout: 0,
    isExplore: false,
    isDaily: true,
  });
});

test("a completed collectible purchase keeps its final amount pending for manual collection", () => {
  const result = calculateProductEarningsSettlement({
    productType: "activity",
    earningsMode: "daily_collectible_24h",
    dailyEarnings: 0.5,
    cyclesToAccrue: 1,
    previousTotal: 4,
    previousPending: 0.5,
    cycleCompleted: true,
    collectAtEnd: true,
  });

  assert.equal(result.totalEarned, 4.5);
  assert.equal(result.pendingEarnings, 1);
  assert.equal(result.payout, 0);
  assert.equal(getUnpaidProductEarnings({
    earningsMode: "daily_collectible_24h",
    previousTotal: result.totalEarned,
    previousPending: result.pendingEarnings,
    collectAtEnd: true,
  }), 1);
});

test("new daily purchases do not pay previously credited totals again at cycle end", () => {
  const result = calculateProductEarningsSettlement({
    productType: "wellness",
    earningsMode: "daily_24h",
    dailyEarnings: 1.25,
    cyclesToAccrue: 1,
    previousTotal: 8.75,
    previousPending: 0,
    cycleCompleted: true,
    collectAtEnd: true,
  });

  assert.equal(result.totalEarned, 10);
  assert.equal(result.payout, 1.25);
  assert.equal(result.pendingEarnings, 0);
});

test("completed daily purchases never pay cumulative credited earnings a second time", () => {
  assert.equal(getUnpaidProductEarnings({
    earningsMode: "daily_24h",
    previousTotal: 10,
    previousPending: 0,
    collectAtEnd: true,
  }), 0);
});

test("active Explore releases accrued total from legacy collect-at-end snapshots", () => {
  const result = calculateProductEarningsSettlement({
    productType: "stability",
    dailyEarnings: 0.75,
    cyclesToAccrue: 1,
    previousTotal: 3,
    previousPending: 0,
    cycleCompleted: false,
    collectAtEnd: true,
  });

  assert.equal(result.payout, 3.75);
  assert.equal(result.pendingEarnings, 0);
});

test("Explore pays its last daily gain at cycle completion, not a second final payout", () => {
  const result = calculateProductEarningsSettlement({
    productType: "stability",
    dailyEarnings: 2,
    cyclesToAccrue: 1,
    previousTotal: 8,
    previousPending: 0,
    cycleCompleted: true,
    collectAtEnd: false,
  });

  assert.equal(result.payout, 2);
  assert.equal(result.totalEarned, 10);
  assert.equal(result.pendingEarnings, 0);
});

test("Parcours and Offres keep cycle-end payouts", () => {
  const inProgress = calculateProductEarningsSettlement({
    productType: "wellness",
    dailyEarnings: 2,
    cyclesToAccrue: 2,
    previousTotal: 0,
    previousPending: 0,
    cycleCompleted: false,
    collectAtEnd: false,
  });
  const completed = calculateProductEarningsSettlement({
    productType: "activity",
    dailyEarnings: 2,
    cyclesToAccrue: 1,
    previousTotal: 4,
    previousPending: 4,
    cycleCompleted: true,
    collectAtEnd: false,
  });

  assert.equal(inProgress.payout, 0);
  assert.equal(inProgress.isDaily, false);
  assert.equal(inProgress.pendingEarnings, 4);
  assert.equal(completed.payout, 6);
  assert.equal(completed.pendingEarnings, 6);

  const vip = calculateProductEarningsSettlement({
    productType: "vip",
    dailyEarnings: 0.2,
    cyclesToAccrue: 30,
    previousTotal: 0,
    previousPending: 0,
    cycleCompleted: false,
    collectAtEnd: false,
  });
  assert.equal(vip.payout, 0);
  assert.equal(vip.pendingEarnings, 6);
});

test("converted purchase snapshots preserve their original payout schedules", () => {
  const legacyExplore = calculateProductEarningsSettlement({
    productType: "stability",
    earningsMode: "legacy_explore_daily",
    dailyEarnings: 0.5,
    cyclesToAccrue: 1,
    previousTotal: 1,
    previousPending: 0,
    cycleCompleted: false,
    collectAtEnd: false,
  });
  const legacyCycleEnd = calculateProductEarningsSettlement({
    productType: "stability",
    earningsMode: "legacy_cycle_end",
    dailyEarnings: 0.5,
    cyclesToAccrue: 1,
    previousTotal: 1,
    previousPending: 1,
    cycleCompleted: false,
    collectAtEnd: false,
  });

  assert.equal(legacyExplore.payout, 0.5);
  assert.equal(legacyExplore.isDaily, true);
  assert.equal(legacyCycleEnd.payout, 0);
  assert.equal(legacyCycleEnd.isDaily, false);
  assert.equal(legacyCycleEnd.pendingEarnings, 1.5);
});
