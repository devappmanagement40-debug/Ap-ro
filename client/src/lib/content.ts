// Helper to read admin-editable text content from the /api/settings key-value map,
// falling back to the field's default when the setting is absent or empty.
import { DEFAULT_WITHDRAWAL_FEE_PERCENT } from "@shared/withdrawal-fees";
import {
  DEFAULT_MAX_WITHDRAWALS_PER_DAY,
  DEFAULT_MIN_DEPOSIT_USDT,
  DEFAULT_MIN_WITHDRAWAL_USDT,
  DEFAULT_WITHDRAWAL_END_HOUR,
  DEFAULT_WITHDRAWAL_START_HOUR,
  MAX_WITHDRAWALS_PER_DAY,
} from "@shared/financial-settings";
import { ALL_CONTENT_FIELDS } from "@shared/content-fields";

const HOME_POPUP_CONTENT_FIELDS = ALL_CONTENT_FIELDS.filter(
  ({ key }) => key === "content_home_popupTitle" || /^content_home_popupLine[1-8]$/.test(key),
);
const HOME_POPUP_CONTENT_DEFAULTS = new Map(
  HOME_POPUP_CONTENT_FIELDS.map(({ key, defaultValue }) => [key, defaultValue]),
);
const HOME_POPUP_NUMBERED_LINE_KEYS = Array.from(
  { length: 7 },
  (_, index) => `content_home_popupLine${index + 2}`,
);

const NON_MINING_ABOUT_TERMS = /(électri|electr|énerg|energy|mobilit|mobility|vélo|velo|scooter|cyclomoteur|recharg|charging)/i;
const LEGACY_COMPANY_COPY = /\b(?:DIAMANT|TGOOD|TGOOG|IELP)\b|entreprise\s+minière|secteur\s+minier|mining\s+company/i;
const OBSOLETE_PAYMENT_COPY = /\b(?:XOF|FCFA)\b|mobile[\s-]?money|\b(?:wave|westpay)\b|orange\s+money|moov\s+money|tmoney/i;
const FINANCIAL_INSTRUCTION_KEYS = new Set([
  "content_rules_section1Body",
  "content_rules_section2Body",
  "content_withdrawal_instruction1",
  "content_withdrawal_instruction5",
  "content_home_popupTitle",
  "content_home_popupLine1",
  "content_home_popupLine2",
  "content_home_popupLine3",
  "content_home_popupLine4",
  "content_home_popupLine5",
  "content_home_popupLine6",
  "content_home_popupLine7",
  "content_home_popupLine8",
  "content_rulespage_depositAnswer",
  "content_rulespage_withdrawalAnswer",
]);
export function displayCurrencyText(value: string): string {
  return value;
}

export function rebrandText(value: string): string {
  return displayCurrencyText(
    value.replace(/\b(?:TGOOD|TGOOG|IELP|DIAMANT)\b/gi, "Axiom"),
  );
}

export function hasObsoletePaymentCopy(value: string): boolean {
  return OBSOLETE_PAYMENT_COPY.test(value);
}

export function getContent(
  settings: Record<string, string> | undefined,
  key: string,
  fallback: string
): string {
  const value = settings?.[key];
  const configuredValue = value !== undefined && value.trim() !== "" ? value : undefined;
  const displayValue = configuredValue;
  const containsOutOfScopeAboutCopy =
    key.startsWith("content_about_") &&
    displayValue !== undefined &&
    NON_MINING_ABOUT_TERMS.test(displayValue);
  const containsLegacyCompanyCopy =
    displayValue !== undefined && LEGACY_COMPANY_COPY.test(displayValue);
  const isFinancialInstructionKey =
    FINANCIAL_INSTRUCTION_KEYS.has(key) ||
    key.startsWith("content_deposit_") ||
    key.startsWith("content_withdrawal_instruction") ||
    key.startsWith("content_rules_section");
  const containsObsoleteFinancialCopy =
    isFinancialInstructionKey &&
    displayValue !== undefined &&
    hasObsoletePaymentCopy(displayValue);
  return rebrandText(displayValue && !containsOutOfScopeAboutCopy && !containsLegacyCompanyCopy && !containsObsoleteFinancialCopy ? displayValue : fallback);
}

const DEFAULT_SETTING_PLACEHOLDERS = {
  minDeposit: DEFAULT_MIN_DEPOSIT_USDT,
  minWithdrawal: DEFAULT_MIN_WITHDRAWAL_USDT,
  withdrawalFees: String(DEFAULT_WITHDRAWAL_FEE_PERCENT),
  withdrawalStartHour: DEFAULT_WITHDRAWAL_START_HOUR,
  withdrawalEndHour: DEFAULT_WITHDRAWAL_END_HOUR,
  maxWithdrawalsPerDay: DEFAULT_MAX_WITHDRAWALS_PER_DAY,
} as const;
const PLACEHOLDER_SETTING_KEYS: Record<keyof typeof DEFAULT_SETTING_PLACEHOLDERS, string> = {
  minDeposit: "minDepositUsdt",
  minWithdrawal: "minWithdrawalUsdt",
  withdrawalFees: "withdrawalFees",
  withdrawalStartHour: "withdrawalStartHour",
  withdrawalEndHour: "withdrawalEndHour",
  maxWithdrawalsPerDay: "maxWithdrawalsPerDay",
};

export function formatSettingPlaceholders(
  value: string,
  settings: Record<string, string> | undefined,
): string {
  return value.replace(
    /\{\{\s*(minDeposit|minWithdrawal|withdrawalFees|withdrawalStartHour|withdrawalEndHour|maxWithdrawalsPerDay)\s*\}\}/g,
    (_match, key: keyof typeof DEFAULT_SETTING_PLACEHOLDERS) => {
      const rawValue = settings?.[PLACEHOLDER_SETTING_KEYS[key]] ?? DEFAULT_SETTING_PLACEHOLDERS[key];
      if (key === "withdrawalFees") {
        const percent = Number(rawValue);
        return Number.isFinite(percent) && percent >= 0 && percent <= 99
          ? percent.toLocaleString("fr-FR", { maximumFractionDigits: 2 })
          : DEFAULT_SETTING_PLACEHOLDERS.withdrawalFees;
      }
      if (key === "withdrawalStartHour" || key === "withdrawalEndHour") {
        return /^(?:0?[0-9]|1[0-9]|2[0-3])$/.test(String(rawValue).trim())
          ? String(Number(rawValue))
          : String(Number(DEFAULT_SETTING_PLACEHOLDERS[key]));
      }
      if (key === "maxWithdrawalsPerDay") {
        const dailyLimit = Number(rawValue);
        return Number.isSafeInteger(dailyLimit) && dailyLimit >= 1 && dailyLimit <= MAX_WITHDRAWALS_PER_DAY
          ? String(dailyLimit)
          : DEFAULT_SETTING_PLACEHOLDERS.maxWithdrawalsPerDay;
      }
      const normalizedValue = String(rawValue).trim();
      const amount = /^\d{1,15}(?:\.\d{1,6})?$/.test(normalizedValue)
        ? Number(normalizedValue)
        : Number.NaN;
      const displayAmount = Number.isFinite(amount) && amount >= 0
        ? amount
        : Number(DEFAULT_SETTING_PLACEHOLDERS[key]);
      return displayAmount.toLocaleString("fr-FR", {
        minimumFractionDigits: key === "minWithdrawal" ? 2 : 0,
        maximumFractionDigits: 6,
      });
    },
  );
}

export function getHomePopupContentDefault(key: string): string {
  return HOME_POPUP_CONTENT_DEFAULTS.get(key) ?? "";
}

export function getHomeAnnouncementBody(settings: Record<string, string> | undefined) {
  const introKey = "content_home_popupLine1";
  const intro = formatSettingPlaceholders(
    getContent(settings, introKey, getHomePopupContentDefault(introKey)),
    settings,
  );
  const lines = HOME_POPUP_NUMBERED_LINE_KEYS.map((key) =>
    formatSettingPlaceholders(
      getContent(settings, key, getHomePopupContentDefault(key)),
      settings,
    ),
  );

  return { intro, lines };
}
