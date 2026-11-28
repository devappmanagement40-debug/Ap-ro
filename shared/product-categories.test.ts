import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeProductType } from "./product-categories";

describe("product category normalization", () => {
  it("maps every previous category and missing value to the one product type", () => {
    assert.equal(normalizeProductType("all"), "stability");
    assert.equal(normalizeProductType(undefined), "stability");
    assert.equal(normalizeProductType("unexpected"), "stability");
    assert.equal(normalizeProductType("wellness"), "stability");
    assert.equal(normalizeProductType("activity"), "stability");
    assert.equal(normalizeProductType("vip"), "stability");
  });
});
