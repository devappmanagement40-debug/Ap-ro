import assert from "node:assert/strict";
import test from "node:test";
import {
  getPasswordStrength,
  hasMinimumPasswordLength,
  MIN_PASSWORD_LENGTH,
} from "./password-strength";

test("requires at least eight characters", () => {
  assert.equal(MIN_PASSWORD_LENGTH, 8);
  assert.equal(hasMinimumPasswordLength("abc123!"), false);
  assert.equal(hasMinimumPasswordLength("abc123!x"), true);
});

test("rates letter-only and number-only passwords as weak", () => {
  assert.equal(getPasswordStrength("abcdefgh").category, "weak");
  assert.equal(getPasswordStrength("12345678").category, "weak");
});

test("rates mixed letters and numbers as medium", () => {
  assert.equal(getPasswordStrength("abc12345").category, "medium");
});

test("rates a password with a special character as strong", () => {
  assert.equal(getPasswordStrength("abc123!x").category, "strong");
  assert.equal(getPasswordStrength("abcdefgh!").category, "strong");
});

test("does not show a strong rating for a short mixed password", () => {
  assert.deepEqual(getPasswordStrength("abc1!xy"), {
    level: 1,
    category: "weak",
    meetsMinimum: false,
  });
});
