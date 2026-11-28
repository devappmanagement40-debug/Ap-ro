export interface StartupDatabaseActions {
  seed: () => Promise<void>;
  migrateLegacyTransactionPasswords: () => Promise<void>;
}

export interface StartupJobScheduler {
  setTimeout: (callback: () => void, delay: number) => unknown;
  setInterval: (callback: () => void, delay: number) => unknown;
}

export interface AutomaticStartupJobs {
  processFinancials: () => void;
  cleanupDepositScreenshots: () => void;
}

export async function runStartupDatabaseMaintenance(
  nodeEnv: string | undefined,
  actions: StartupDatabaseActions,
): Promise<boolean> {
  if (nodeEnv === "development") return false;

  await actions.seed();
  await actions.migrateLegacyTransactionPasswords();
  return true;
}

export function scheduleAutomaticStartupJobs(
  nodeEnv: string | undefined,
  jobs: AutomaticStartupJobs,
  scheduler: StartupJobScheduler = globalThis,
): boolean {
  if (nodeEnv === "development") return false;

  scheduler.setTimeout(jobs.processFinancials, 5_000);
  scheduler.setInterval(jobs.processFinancials, 5 * 60 * 1_000);
  scheduler.setTimeout(jobs.cleanupDepositScreenshots, 10_000);
  scheduler.setInterval(jobs.cleanupDepositScreenshots, 60 * 60 * 1_000);
  return true;
}
