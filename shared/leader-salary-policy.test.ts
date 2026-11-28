import test from "node:test";
import assert from "node:assert/strict";
import {
  canClaimLeaderSalaryTier,
  leaderSalaryProgressPercent,
} from "./leader-salary-policy";

test("a salary tier unlocks at its cumulative investment threshold", () => {
  assert.equal(canClaimLeaderSalaryTier(499_999, 500_000, false), false);
  assert.equal(canClaimLeaderSalaryTier(500_000, 500_000, false), true);
  assert.equal(canClaimLeaderSalaryTier(600_000, 500_000, false), true);
  assert.equal(canClaimLeaderSalaryTier(600_000, 500_000, true), false);
});

test("salary progress is bounded and rejects invalid totals", () => {
  assert.equal(leaderSalaryProgressPercent(250_000, 500_000), 50);
  assert.equal(leaderSalaryProgressPercent(700_000, 500_000), 100);
  assert.equal(leaderSalaryProgressPercent(-1, 500_000), 0);
  assert.equal(leaderSalaryProgressPercent(100, 0), 0);
});
