export type ProductEarningsMode =
  | "daily_24h"
  | "daily_collectible_24h"
  | "legacy_explore_daily"
  | "legacy_cycle_end";

export type ProductEarningsSettlementInput = {
  productType: unknown;
  earningsMode?: ProductEarningsMode;
  dailyEarnings: number;
  cyclesToAccrue: number;
  previousTotal: number;
  previousPending: number;
  cycleCompleted: boolean;
  collectAtEnd: boolean;
};

export type ProductEarningsSettlement = {
  accrued: number;
  totalEarned: number;
  pendingEarnings: number;
  payout: number;
  isExplore: boolean;
  isDaily: boolean;
};

const roundCurrency = (value: number) => Number(value.toFixed(2));

export function getUnpaidProductEarnings({
  earningsMode,
  previousTotal,
  previousPending,
  collectAtEnd,
}: {
  earningsMode?: ProductEarningsMode;
  previousTotal: number;
  previousPending: number;
  collectAtEnd: boolean;
}): number {
  if (earningsMode === "daily_24h" || earningsMode === "daily_collectible_24h") {
    return previousPending;
  }
  return collectAtEnd ? previousTotal : previousPending;
}

function isLegacyExploreType(productType: unknown): boolean {
  return productType === "stability" || productType === "all" || productType == null;
}

export function isDailyProductEarnings({
  productType,
  earningsMode,
}: Pick<ProductEarningsSettlementInput, "productType" | "earningsMode">): boolean {
  if (
    earningsMode === "daily_24h" ||
    earningsMode === "daily_collectible_24h" ||
    earningsMode === "legacy_explore_daily"
  ) return true;
  if (earningsMode === "legacy_cycle_end") return false;
  return isLegacyExploreType(productType);
}

export function calculateProductEarningsSettlement({
  productType,
  earningsMode,
  dailyEarnings,
  cyclesToAccrue,
  previousTotal,
  previousPending,
  cycleCompleted,
  collectAtEnd,
}: ProductEarningsSettlementInput): ProductEarningsSettlement {
  const isExplore = earningsMode === "legacy_explore_daily" ||
    (!earningsMode && isLegacyExploreType(productType));
  const isDaily = isDailyProductEarnings({ productType, earningsMode });
  const accrued = roundCurrency(dailyEarnings * cyclesToAccrue);
  const totalEarned = roundCurrency(previousTotal + accrued);

  if (earningsMode === "daily_collectible_24h") {
    return {
      accrued,
      totalEarned,
      pendingEarnings: roundCurrency(previousPending + accrued),
      payout: 0,
      isExplore,
      isDaily,
    };
  }

  if (isDaily) {
    // New daily purchases have already paid previousTotal; only release
    // pending amounts if any. Legacy Explore keeps its rollout catch-up rule.
    const previouslyUnpaid = earningsMode === "daily_24h"
      ? previousPending
      : collectAtEnd
        ? Math.max(previousTotal, previousPending)
        : previousPending;

    return {
      accrued,
      totalEarned,
      pendingEarnings: 0,
      payout: roundCurrency(previouslyUnpaid + accrued),
      isExplore,
      isDaily,
    };
  }

  const pendingEarnings = collectAtEnd
    ? previousPending
    : roundCurrency(previousPending + accrued);

  return {
    accrued,
    totalEarned,
    pendingEarnings,
    payout: cycleCompleted
      ? collectAtEnd
        ? totalEarned
        : pendingEarnings
      : 0,
    isExplore,
    isDaily,
  };
}
