import { equal } from "node:assert/strict";
import { test } from "node:test";
import {
  getCustomerMarket,
  isCountryCode,
  isSupportedMarketCountryCode,
  SUPPORTED_MARKET_COUNTRY_CODES,
} from "./country-codes";
import { loginSchema, registerSchema } from "./schema";
import { AUTH_COUNTRY_CATALOG, DEFAULT_AUTH_COUNTRY_CODE } from "./auth-country-catalog";

test("country code validation accepts known uppercase phone regions", () => {
  equal(isCountryCode("CI"), true);
  equal(isCountryCode("TG"), true);
  equal(isCountryCode("US"), true);
  equal(isCountryCode("GH"), true);
  equal(isCountryCode("ci"), false);
  equal(isCountryCode("CIV"), false);
  equal(isCountryCode("1A"), false);
});

test("country metadata remains available while every country uses the global market", () => {
  equal(SUPPORTED_MARKET_COUNTRY_CODES.join(","), "CI,TG");
  equal(isSupportedMarketCountryCode("CI"), true);
  equal(isSupportedMarketCountryCode("TG"), true);
  equal(isSupportedMarketCountryCode("CD"), false);
  equal(isSupportedMarketCountryCode("GH"), false);
  equal(getCustomerMarket("CI"), "international");
  equal(getCustomerMarket("TG"), "international");
  equal(getCustomerMarket("CD"), "international");
  equal(getCustomerMarket("US"), "international");
});

test("registration and login accept phone countries worldwide and reject invalid codes", () => {
  const registration = {
    fullName: "Test Account",
    email: "test@example.com",
    phone: "0123456789",
    password: "strongpass",
    captchaCode: "abc123",
  };
  const login = {
    phone: "0123456789",
    password: "strongpass",
  };

  equal(registerSchema.safeParse({ ...registration, country: "CI" }).success, true);
  equal(registerSchema.safeParse({ ...registration, country: "TG" }).success, true);
  equal(registerSchema.safeParse({ ...registration, country: "CD" }).success, true);
  equal(registerSchema.safeParse({ ...registration, country: "GH" }).success, true);
  equal(registerSchema.safeParse({ ...registration, country: "US" }).success, true);
  equal(registerSchema.safeParse({ ...registration, country: "CIV" }).success, false);
  equal(registerSchema.safeParse({ ...registration, country: "ZZ" }).success, false);
  equal(loginSchema.safeParse({ ...login, country: "CI" }).success, true);
  equal(loginSchema.safeParse({ ...login, country: "TG" }).success, true);
  equal(loginSchema.safeParse({ ...login, country: "CD" }).success, true);
  equal(loginSchema.safeParse({ ...login, country: "GH" }).success, true);
  equal(loginSchema.safeParse({ ...login, country: "US" }).success, true);
  equal(loginSchema.safeParse({ ...login, country: "CIV" }).success, false);
  equal(loginSchema.safeParse({ ...login, country: "ZZ" }).success, false);

  equal(loginSchema.safeParse({
    method: "email",
    email: " TEST@Example.com ",
    password: "strongpass",
  }).success, true);
  equal(loginSchema.safeParse({
    method: "email",
    email: "not-an-email",
    password: "strongpass",
  }).success, false);
});

test("phone registration requires a phone and does not retain an email", () => {
  const registration = {
    method: "phone" as const,
    fullName: "Test Account",
    phone: "0123456789",
    country: "CI",
    password: "strongpass",
    captchaCode: "abc123",
  };

  const parsed = registerSchema.safeParse(registration);
  equal(parsed.success, true);
  if (parsed.success) {
    equal(parsed.data.method, "phone");
    equal(parsed.data.phone, "0123456789");
    equal(parsed.data.email, undefined);
  }
  const trimmedName = registerSchema.safeParse({
    ...registration,
    fullName: "  Test Account  ",
  });
  equal(trimmedName.success, true);
  if (trimmedName.success) equal(trimmedName.data.fullName, "Test Account");
  const phoneWithUnusedEmail = registerSchema.safeParse({
    ...registration,
    email: "not-an-email",
  });
  equal(phoneWithUnusedEmail.success, true);
  if (phoneWithUnusedEmail.success) equal(phoneWithUnusedEmail.data.email, undefined);

  equal(registerSchema.safeParse({ ...registration, phone: "" }).success, false);
});

test("email registration requires and normalizes an email without a phone", () => {
  const registration = {
    method: "email" as const,
    fullName: "Member",
    country: "CI",
    password: "strongpass",
    captchaCode: "abc123",
  };

  equal(registerSchema.safeParse(registration).success, false);
  equal(registerSchema.safeParse({ ...registration, email: "not-an-email" }).success, false);

  const parsed = registerSchema.safeParse({
    ...registration,
    email: "  TEST@Example.com  ",
    phone: "0123456789",
  });
  equal(parsed.success, true);
  if (parsed.success) {
    equal(parsed.data.method, "email");
    equal(parsed.data.email, "test@example.com");
    equal(parsed.data.phone, "");
  }
});

test("authentication country catalog includes international names and calling prefixes", () => {
  equal(AUTH_COUNTRY_CATALOG.length >= 240, true);
  const plusOneCount = AUTH_COUNTRY_CATALOG.filter((country) => country.phonePrefix === "1").length;
  equal(plusOneCount > 0, true);
  equal(AUTH_COUNTRY_CATALOG.slice(0, plusOneCount).every((country) => country.phonePrefix === "1"), true);
  equal(AUTH_COUNTRY_CATALOG.slice(plusOneCount).some((country) => country.phonePrefix === "1"), false);
  equal(AUTH_COUNTRY_CATALOG.find((country) => country.code === "CI")?.phonePrefix, "225");
  equal(AUTH_COUNTRY_CATALOG.find((country) => country.code === "US")?.phonePrefix, "1");
  equal(AUTH_COUNTRY_CATALOG.find((country) => country.code === DEFAULT_AUTH_COUNTRY_CODE)?.phonePrefix, "1");
  equal(AUTH_COUNTRY_CATALOG.every((country) => country.name.length > 0 && /^\d+$/.test(country.phonePrefix)), true);
});