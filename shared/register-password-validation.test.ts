import assert from "node:assert/strict";
import test from "node:test";
import { registerSchema } from "./schema";

const validRegistration = {
  method: "email" as const,
  fullName: "Test Account",
  email: "account@example.com",
  country: "CI",
  password: "letters1",
  captchaCode: "ABC123",
};

test("accepts an eight-character account password", () => {
  assert.equal(registerSchema.safeParse(validRegistration).success, true);
});

test("rejects account passwords shorter than eight characters", () => {
  const result = registerSchema.safeParse({ ...validRegistration, password: "abc123!" });
  assert.equal(result.success, false);
  if (!result.success) {
    assert.ok(result.error.issues.some((issue) => issue.path.includes("password")));
  }
});

test("requires any supplied withdrawal PIN to contain eight characters", () => {
  const result = registerSchema.safeParse({
    ...validRegistration,
    transactionPassword: "1234567",
  });
  assert.equal(result.success, false);
  if (!result.success) {
    assert.ok(result.error.issues.some((issue) => issue.path.includes("transactionPassword")));
  }
});

test("accepts an eight-character withdrawal PIN", () => {
  assert.equal(registerSchema.safeParse({
    ...validRegistration,
    transactionPassword: "12345678",
  }).success, true);
});
