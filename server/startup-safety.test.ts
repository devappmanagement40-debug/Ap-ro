import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  runStartupDatabaseMaintenance,
  scheduleAutomaticStartupJobs,
  type StartupJobScheduler,
} from "./startup-safety";

test("the development command does not run database schema pushes", async () => {
  const packageJson = JSON.parse(
    await readFile(new URL("../package.json", import.meta.url), "utf8"),
  ) as { scripts: Record<string, string> };
  const devCommand = packageJson.scripts.dev;

  assert.match(devCommand, /NODE_ENV=development/);
  assert.doesNotMatch(devCommand, /db:push|drizzle-kit\s+push/);
});

test("development startup skips seed and legacy password migration", async () => {
  const actions: string[] = [];

  const ran = await runStartupDatabaseMaintenance("development", {
    seed: async () => {
      actions.push("seed");
    },
    migrateLegacyTransactionPasswords: async () => {
      actions.push("migrate");
    },
  });

  assert.equal(ran, false);
  assert.deepEqual(actions, []);
});

test("production startup preserves seed and legacy password migration", async () => {
  const actions: string[] = [];

  const ran = await runStartupDatabaseMaintenance("production", {
    seed: async () => {
      actions.push("seed");
    },
    migrateLegacyTransactionPasswords: async () => {
      actions.push("migrate");
    },
  });

  assert.equal(ran, true);
  assert.deepEqual(actions, ["seed", "migrate"]);
});

test("development startup does not schedule automatic financial jobs", () => {
  const scheduled: Array<{ kind: "timeout" | "interval"; delay: number; callback: () => void }> = [];
  const scheduler: StartupJobScheduler = {
    setTimeout: (callback, delay) => scheduled.push({ kind: "timeout", delay, callback }),
    setInterval: (callback, delay) => scheduled.push({ kind: "interval", delay, callback }),
  };
  let financialRuns = 0;
  let screenshotCleanups = 0;

  const scheduledJobs = scheduleAutomaticStartupJobs(
    "development",
    {
      processFinancials: () => {
        financialRuns += 1;
      },
      cleanupDepositScreenshots: () => {
        screenshotCleanups += 1;
      },
    },
    scheduler,
  );

  assert.equal(scheduledJobs, false);
  assert.deepEqual(scheduled, []);
  assert.equal(financialRuns, 0);
  assert.equal(screenshotCleanups, 0);
});

test("production startup preserves automatic financial and cleanup schedules", () => {
  const scheduled: Array<{ kind: "timeout" | "interval"; delay: number; callback: () => void }> = [];
  const scheduler: StartupJobScheduler = {
    setTimeout: (callback, delay) => scheduled.push({ kind: "timeout", delay, callback }),
    setInterval: (callback, delay) => scheduled.push({ kind: "interval", delay, callback }),
  };
  let financialRuns = 0;
  let screenshotCleanups = 0;

  const scheduledJobs = scheduleAutomaticStartupJobs(
    "production",
    {
      processFinancials: () => {
        financialRuns += 1;
      },
      cleanupDepositScreenshots: () => {
        screenshotCleanups += 1;
      },
    },
    scheduler,
  );

  assert.equal(scheduledJobs, true);
  assert.deepEqual(
    scheduled.map(({ kind, delay }) => ({ kind, delay })),
    [
      { kind: "timeout", delay: 5_000 },
      { kind: "interval", delay: 5 * 60 * 1_000 },
      { kind: "timeout", delay: 10_000 },
      { kind: "interval", delay: 60 * 60 * 1_000 },
    ],
  );

  for (const job of scheduled) job.callback();
  assert.equal(financialRuns, 2);
  assert.equal(screenshotCleanups, 2);
});
