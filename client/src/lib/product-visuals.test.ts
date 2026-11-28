import assert from "node:assert/strict";
import test from "node:test";
import { getProductImageUrl } from "./product-visuals";

test("legacy product images are hidden without changing the product record", () => {
  assert.equal(getProductImageUrl("/uploads/diamant-stabiliser-01.jpg"), null);
  assert.equal(getProductImageUrl("https://example.com/mining-hero.jpg"), null);
});

test("current product images remain visible", () => {
  assert.equal(getProductImageUrl("/uploads/axiom-product.jpg"), "/uploads/axiom-product.jpg");
});
