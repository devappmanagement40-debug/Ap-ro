import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_SUPPORT_TELEGRAM_URL,
  normalizeTelegramSupportUrl,
  resolveSupportTelegramUrl,
} from "./support-settings";

test("uses the selected customer-service Telegram URL when one is configured", () => {
  assert.equal(
    resolveSupportTelegramUrl("https://t.me/other_support"),
    "https://t.me/other_support",
  );
});

test("removes an @ prefix from a Telegram username URL", () => {
  assert.equal(
    normalizeTelegramSupportUrl(" https://t.me/@Decaooj "),
    DEFAULT_SUPPORT_TELEGRAM_URL,
  );
});

test("uses the provided customer-service link when no link is saved yet", () => {
  assert.equal(resolveSupportTelegramUrl(""), DEFAULT_SUPPORT_TELEGRAM_URL);
});

test("normalization does not alter Telegram invite links", () => {
  assert.equal(
    normalizeTelegramSupportUrl("https://t.me/+AbCd123"),
    "https://t.me/+AbCd123",
  );
});
