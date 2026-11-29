import test from "node:test";
import assert from "node:assert/strict";
import {
  adminStakingProductBulkSchema,
  adminStakingProductSchema,
  adminStakingProductUpdateSchema,
} from "./staking-validation";

const validProduct = {
  name: "Produit exemple",
  description: "",
  price: "1000",
  returnAmount: "1200",
  lockDays: "30",
  launchDate: "2026-11-30T12:00",
  imageUrl: "",
  isActive: true,
};

test("accepts valid admin product values and converts numeric strings", () => {
  const result = adminStakingProductSchema.parse(validProduct);
  assert.equal(result.price, 1000);
  assert.equal(result.returnAmount, 1200);
  assert.equal(result.lockDays, 30);
});

test("rejects incomplete, fractional, negative, and invalid-date product values", () => {
  assert.equal(adminStakingProductSchema.safeParse({ ...validProduct, name: " " }).success, false);
  assert.equal(adminStakingProductSchema.safeParse({ ...validProduct, price: "1.5" }).success, false);
  assert.equal(adminStakingProductSchema.safeParse({ ...validProduct, returnAmount: "-2" }).success, false);
  assert.equal(adminStakingProductSchema.safeParse({ ...validProduct, launchDate: "not-a-date" }).success, false);
});

test("allows partial edits but validates provided fields", () => {
  assert.equal(adminStakingProductUpdateSchema.safeParse({ isActive: false }).success, true);
  assert.equal(adminStakingProductUpdateSchema.safeParse({ price: "0" }).success, false);
});

test("requires a complete non-empty batch within the supported limit", () => {
  assert.equal(adminStakingProductBulkSchema.safeParse({ products: [validProduct] }).success, true);
  assert.equal(adminStakingProductBulkSchema.safeParse({ products: [] }).success, false);
  assert.equal(adminStakingProductBulkSchema.safeParse({
    products: Array.from({ length: 21 }, () => validProduct),
  }).success, false);
});
