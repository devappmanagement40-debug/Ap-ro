export interface VipProgress {
  level: number;
  totalInvestmentUsdt: number;
  progressPercent: number;
  nextLevel: number | null;
  nextThresholdUsdt: number | null;
  amountRemainingUsdt: number | null;
}

interface EligiblePurchase {
  amountCents: number;
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

/** Parse a non-negative USDT amount with cent precision into integer cents. */
export function parseUsdtAmountCents(value: unknown): number | null {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  const raw = typeof value === "number" ? String(value) : String(value).trim();
  const match = raw.match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) return null;
  const whole = Number(match[1]);
  const fraction = Number((match[2] ?? "").padEnd(2, "0"));
  const cents = whole * 100 + fraction;
  return Number.isSafeInteger(cents) ? cents : null;
}

function personalPaidPurchases(purchases: readonly unknown[]): EligiblePurchase[] {
  const eligible: EligiblePurchase[] = [];
  for (const value of purchases) {
    const root = record(value);
    if (!root) continue;
    const purchase = record(root.userProduct) ?? root;
    const currentProduct = record(root.product) ?? record(purchase.product);
    const snapshot =
      record(purchase.productSnapshot) ??
      record(root.productSnapshot) ??
      currentProduct;
    if (!snapshot) continue;
    if (purchase.assignedByAdmin === true || root.assignedByAdmin === true) continue;
    const isFree = snapshot.isFree === undefined
      ? currentProduct?.isFree === true
      : snapshot.isFree === true;
    if (isFree) continue;
    const currency = String(snapshot.currency ?? currentProduct?.currency ?? "").toUpperCase();
    if (currency !== "USDT") continue;
    const amountCents = parseUsdtAmountCents(snapshot.price ?? currentProduct?.price);
    if (amountCents === null || amountCents <= 0) continue;
    eligible.push({ amountCents });
  }
  return eligible;
}

/** Sum historical personal paid USDT purchases; completed products still count. */
export function sumPaidUsdtInvestmentCents(purchases: readonly unknown[]): number {
  let totalCents = 0;
  for (const purchase of personalPaidPurchases(purchases)) {
    totalCents += purchase.amountCents;
    if (!Number.isSafeInteger(totalCents)) {
      throw new Error("Le cumul des achats dépasse la limite autorisée.");
    }
  }
  return totalCents;
}

/** VIP ranks are retired; preserve lifetime purchase totals but expose no rank. */
export function calculateVipProgress(purchases: readonly unknown[]): VipProgress {
  return {
    level: 0,
    totalInvestmentUsdt: sumPaidUsdtInvestmentCents(purchases) / 100,
    progressPercent: 0,
    nextLevel: null,
    nextThresholdUsdt: null,
    amountRemainingUsdt: null,
  };
}
