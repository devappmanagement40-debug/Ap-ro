export const DEFAULT_REFERRAL_COMMISSION_RATES = {
  level1Commission: "12",
  level2Commission: "3",
  level3Commission: "2",
  level4Commission: "2",
} as const;

export const REFERRAL_COMMISSION_SETTING_KEYS = [
  "level1Commission",
  "level2Commission",
  "level3Commission",
  "level4Commission",
] as const;

export type ReferralCommissionSettingKey =
  typeof REFERRAL_COMMISSION_SETTING_KEYS[number];

export function parseReferralCommissionRate(value: unknown): number | null {
  const rate = typeof value === "number"
    ? value
    : typeof value === "string" && value.trim() !== ""
      ? Number(value.trim())
      : Number.NaN;
  return Number.isFinite(rate) && rate >= 0 && rate <= 100 ? rate : null;
}

export function getReferralCommissionRates(
  settings: Partial<Record<ReferralCommissionSettingKey, string>>,
): number[] {
  return REFERRAL_COMMISSION_SETTING_KEYS.map((key) => {
    const parsed = parseReferralCommissionRate(settings[key]);
    const rate = parsed ?? Number(DEFAULT_REFERRAL_COMMISSION_RATES[key]);
    return rate / 100;
  });
}