import test from "node:test";
import assert from "node:assert/strict";
import { LEADER_SALARY_STARTER_TIERS } from "./leader-salary-defaults";

test("leader salary starts with five ordered, inactive reward tiers", () => {
  assert.deepEqual(
    LEADER_SALARY_STARTER_TIERS.map((tier) => tier.name),
    ["Téléphone", "Ordinateur", "Moto", "Toyota", "Tesla"],
  );
  assert.deepEqual(
    LEADER_SALARY_STARTER_TIERS.map((tier) => tier.sortOrder),
    [1, 2, 3, 4, 5],
  );
  assert.ok(LEADER_SALARY_STARTER_TIERS.every((tier) => !tier.isActive && tier.imageUrl.startsWith("/images/leader-salary/")));
  assert.ok(LEADER_SALARY_STARTER_TIERS.every((tier) => Number(tier.requiredInvestmentUsdt) > 0 && Number(tier.rewardUsdt) > 0));
});
