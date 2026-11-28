import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_WITHDRAWAL_DAYS,
  DEFAULT_WITHDRAWAL_END_HOUR,
  DEFAULT_WITHDRAWAL_START_HOUR,
  parseWithdrawalSchedule,
} from "./financial-settings";

test("uses the centralized schedule defaults when values are missing", () => {
  assert.deepEqual(parseWithdrawalSchedule({}), {
    startHour: Number(DEFAULT_WITHDRAWAL_START_HOUR),
    endHour: Number(DEFAULT_WITHDRAWAL_END_HOUR),
    days: DEFAULT_WITHDRAWAL_DAYS.split(",").map(Number),
    maxPerDay: 1,
  });
});

test("accepts a valid admin-configured schedule", () => {
  assert.deepEqual(parseWithdrawalSchedule({
    withdrawalStartHour: "10",
    withdrawalEndHour: "16",
    withdrawalDays: "1,3,5",
    maxWithdrawalsPerDay: "4",
  }), {
    startHour: 10,
    endHour: 16,
    days: [1, 3, 5],
    maxPerDay: 4,
  });
});

test("rejects invalid hours, days, duplicate days, and limits", () => {
  for (const invalid of [
    { withdrawalStartHour: "24" },
    { withdrawalStartHour: "17", withdrawalEndHour: "9" },
    { withdrawalDays: "1,8" },
    { withdrawalDays: "1,1" },
    { withdrawalDays: "" },
    { maxWithdrawalsPerDay: "0" },
    { maxWithdrawalsPerDay: "11" },
    { maxWithdrawalsPerDay: "2.5" },
  ]) {
    assert.equal(parseWithdrawalSchedule(invalid), null);
  }
});
