export function canClaimLeaderSalaryTier(
  investedCents: number,
  requiredCents: number,
  alreadyClaimed: boolean,
): boolean {
  return !alreadyClaimed &&
    Number.isSafeInteger(investedCents) &&
    investedCents >= 0 &&
    Number.isSafeInteger(requiredCents) &&
    requiredCents > 0 &&
    investedCents >= requiredCents;
}

export function leaderSalaryProgressPercent(
  investedCents: number,
  requiredCents: number,
): number {
  if (
    !Number.isSafeInteger(investedCents) ||
    investedCents < 0 ||
    !Number.isSafeInteger(requiredCents) ||
    requiredCents <= 0
  ) {
    return 0;
  }
  return Math.min(100, (investedCents / requiredCents) * 100);
}
