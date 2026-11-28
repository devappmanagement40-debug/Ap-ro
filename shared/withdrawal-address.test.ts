import assert from "node:assert/strict";
import test from "node:test";
import { isValidUsdtBep20Address } from "./withdrawal-address";

test("accepts a 20-byte hexadecimal BEP20 address", () => {
  assert.equal(isValidUsdtBep20Address(`0x${"a".repeat(40)}`), true);
  assert.equal(isValidUsdtBep20Address(`0x${"A1".repeat(20)}`), true);
  assert.equal(isValidUsdtBep20Address(`  0x${"b".repeat(40)}  `), true);
});

test("rejects missing prefixes, wrong lengths, and non-hex characters", () => {
  assert.equal(isValidUsdtBep20Address(""), false);
  assert.equal(isValidUsdtBep20Address("1".repeat(40)), false);
  assert.equal(isValidUsdtBep20Address(`0x${"c".repeat(39)}`), false);
  assert.equal(isValidUsdtBep20Address(`0x${"d".repeat(41)}`), false);
  assert.equal(isValidUsdtBep20Address(`0x${"g".repeat(40)}`), false);
  assert.equal(isValidUsdtBep20Address(null), false);
  assert.equal(isValidUsdtBep20Address(123), false);
});
