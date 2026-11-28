export const DEFAULT_MIN_DEPOSIT_XOF = 2500;
export const DEFAULT_DEPOSIT_PRESET_AMOUNTS = "2500,5000,7000,10000,15000,20000,50000,70000";
export const DEFAULT_MIN_WITHDRAWAL_XOF = 1200;
export const DEFAULT_MIN_DEPOSIT_USDT = "13";
export const DEFAULT_DEPOSIT_PRESET_AMOUNTS_USDT = "2,5,10,20,50";
export const DEFAULT_MIN_WITHDRAWAL_USDT = "0.5";
export const DEFAULT_MAX_WITHDRAWAL_USDT = "2000";
export const DEFAULT_WITHDRAWAL_FEE_PERCENT = 3;
export const DEFAULT_WITHDRAWAL_START_HOUR = "9";
export const DEFAULT_WITHDRAWAL_END_HOUR = "17";
export const DEFAULT_WITHDRAWAL_DAYS = "1,2,3,4,5";
export const DEFAULT_MAX_WITHDRAWALS_PER_DAY = "1";
export const MAX_WITHDRAWALS_PER_DAY = 10;
export const DEFAULT_XOF_PER_USDT = 500;
export const MAX_XOF_PER_USDT = 1_000_000;

export interface WithdrawalSchedule {
  startHour: number;
  endHour: number;
  days: number[];
  maxPerDay: number;
}

export function parseWithdrawalSchedule(
  settings: Partial<Record<
    "withdrawalStartHour" | "withdrawalEndHour" | "withdrawalDays" | "maxWithdrawalsPerDay",
    string
  >>,
): WithdrawalSchedule | null {
  const parseHour = (value: string | undefined, fallback: string) => {
    const raw = value ?? fallback;
    if (!/^(?:0?[0-9]|1[0-9]|2[0-3])$/.test(raw.trim())) return null;
    return Number(raw);
  };
  const startHour = parseHour(settings.withdrawalStartHour, DEFAULT_WITHDRAWAL_START_HOUR);
  const endHour = parseHour(settings.withdrawalEndHour, DEFAULT_WITHDRAWAL_END_HOUR);
  const rawDays = settings.withdrawalDays ?? DEFAULT_WITHDRAWAL_DAYS;
  const dayParts = rawDays.split(",").map((day) => day.trim());
  const days = dayParts.map(Number);
  const rawMaxPerDay = settings.maxWithdrawalsPerDay ?? DEFAULT_MAX_WITHDRAWALS_PER_DAY;
  const maxPerDay = Number(rawMaxPerDay.trim());

  if (
    startHour === null
    || endHour === null
    || startHour >= endHour
    || dayParts.length === 0
    || dayParts.some((day) => !/^[0-6]$/.test(day))
    || new Set(days).size !== days.length
    || !Number.isSafeInteger(maxPerDay)
    || maxPerDay < 1
    || maxPerDay > MAX_WITHDRAWALS_PER_DAY
  ) {
    return null;
  }

  return { startHour, endHour, days, maxPerDay };
}

export function parseXofPerUsdt(value: unknown): number | null {
  const parsed = typeof value === "number"
    ? value
    : typeof value === "string" && value.trim() !== ""
      ? Number(value.trim())
      : Number.NaN;

  return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= MAX_XOF_PER_USDT
    ? parsed
    : null;
}
