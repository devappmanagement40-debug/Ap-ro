import test from "node:test";
import assert from "node:assert/strict";
import {
  leaderSalaryTierCreateSchema,
  leaderSalaryTierUpdateSchema,
} from "./leader-salary-validation";

const validTier = {
  name: "Palier 1",
  description: "Premier seuil d’investissement",
  requiredInvestmentUsdt: "5000",
  rewardUsdt: "50.25",
  sortOrder: "1",
};

test("leader salary tier accepts cent-precision USDT thresholds and eight-decimal rewards", () => {
  assert.equal(leaderSalaryTierCreateSchema.safeParse({
    ...validTier,
    requiredInvestmentUsdt: "5000.25",
    rewardUsdt: "12.12345678",
    imageUrl: "/images/leader-salary/phone.webp",
  }).success, true);
});

test("leader salary tier images must use a local site path", () => {
  assert.equal(leaderSalaryTierCreateSchema.safeParse({
    ...validTier,
    imageUrl: "https://example.com/phone.png",
  }).success, false);
  assert.equal(leaderSalaryTierCreateSchema.safeParse({
    ...validTier,
    imageUrl: "//example.com/phone.png",
  }).success, false);
});

test("leader salary tier rejects invalid thresholds and rewards", () => {
  assert.equal(leaderSalaryTierCreateSchema.safeParse({
    ...validTier,
    requiredInvestmentUsdt: "5000.001",
  }).success, false);
  assert.equal(leaderSalaryTierCreateSchema.safeParse({
    ...validTier,
    requiredInvestmentUsdt: "0",
  }).success, false);
  assert.equal(leaderSalaryTierCreateSchema.safeParse({
    ...validTier,
    rewardUsdt: "12.123456789",
  }).success, false);
});

test("leader salary tier updates require at least one valid field", () => {
  assert.equal(leaderSalaryTierUpdateSchema.safeParse({}).success, false);
  assert.equal(leaderSalaryTierUpdateSchema.safeParse({ isActive: false }).success, true);
  assert.equal(leaderSalaryTierUpdateSchema.safeParse({ requiredInvestmentUsdt: "5000" }).success, true);
});
