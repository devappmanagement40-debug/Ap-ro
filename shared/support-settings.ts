export const DEFAULT_SUPPORT_TELEGRAM_URL = "https://t.me/Decaooj";

export function normalizeTelegramSupportUrl(value: string | undefined): string {
  return (value || "")
    .trim()
    .replace(/^(https?:\/\/(?:www\.)?(?:t\.me|telegram\.me)\/)@/i, "$1");
}

export function resolveSupportTelegramUrl(value: string | undefined): string {
  return normalizeTelegramSupportUrl(value) || DEFAULT_SUPPORT_TELEGRAM_URL;
}
