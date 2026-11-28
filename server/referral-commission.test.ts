import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseStorage } from "./storage";
import {
  DEFAULT_REFERRAL_COMMISSION_RATES,
  getReferralCommissionRates,
  parseReferralCommissionRate,
} from "@shared/referral-commission-settings";

test("valide un taux de commission admin et refuse les valeurs hors limites", () => {
  assert.equal(parseReferralCommissionRate("1.5"), 1.5);
  assert.equal(parseReferralCommissionRate("0"), 0);
  assert.equal(parseReferralCommissionRate("100"), 100);
  assert.equal(parseReferralCommissionRate(""), null);
  assert.equal(parseReferralCommissionRate("-0.01"), null);
  assert.equal(parseReferralCommissionRate("100.01"), null);
  assert.equal(parseReferralCommissionRate("NaN"), null);
});

test("utilise les taux par défaut et applique le taux admin du niveau 4", () => {
  assert.equal(DEFAULT_REFERRAL_COMMISSION_RATES.level4Commission, "2");
  assert.deepEqual(
    getReferralCommissionRates({ level4Commission: "1.5" }),
    [0.12, 0.03, 0.02, 0.015],
  );
  assert.deepEqual(
    getReferralCommissionRates({}),
    [0.12, 0.03, 0.02, 0.02],
  );
});

test("crédite les commissions de parrainage sur chacun des achats payants", async () => {
  const service = Object.create(DatabaseStorage.prototype) as DatabaseStorage;
  const accounts = new Map<number, any>([
    [10, { id: 10, fullName: "Filleul", referredBy: "L1", totalEarnings: "0" }],
    [20, { id: 20, fullName: "Niveau 1", referredBy: "L2", totalEarnings: "0" }],
    [30, { id: 30, fullName: "Niveau 2", referredBy: "L3", totalEarnings: "0" }],
    [40, { id: 40, fullName: "Niveau 3", referredBy: "L4", totalEarnings: "0" }],
    [50, { id: 50, fullName: "Niveau 4", referredBy: "L5", totalEarnings: "0" }],
    [60, { id: 60, fullName: "Niveau 5", referredBy: null, totalEarnings: "0" }],
  ]);
  const codes = new Map([
    ["L1", accounts.get(20)!],
    ["L2", accounts.get(30)!],
    ["L3", accounts.get(40)!],
    ["L4", accounts.get(50)!],
    ["L5", accounts.get(60)!],
  ]);
  const commissions: any[] = [];
  const transactions: any[] = [];
  const settings: Record<string, string> = {
    level1Commission: "12",
    level2Commission: "3",
    level3Commission: "2",
  };

  service.getUser = async (id) => accounts.get(id);
  service.getSettings = async () => settings;
  service.getUserByReferralCode = async (code) => codes.get(code);
  service.updateUser = async (id, changes) => {
    const account = accounts.get(id);
    if (!account) throw new Error("test account missing");
    Object.assign(account, changes);
    return account;
  };
  service.createReferralCommission = async (commission) => {
    commissions.push(commission);
    return commission as any;
  };
  service.createTransaction = async (transaction) => {
    transactions.push(transaction);
    return transaction as any;
  };

  await service.processReferralCommissions(10, 1_000, 101);
  settings.level4Commission = "1.5";
  await service.processReferralCommissions(10, 2_000, 102);

  assert.equal(commissions.length, 8);
  assert.equal(transactions.length, 8);
  assert.deepEqual(
    commissions.map(({ level, amount, productId }) => ({ level, amount, productId })),
    [
      { level: 1, amount: "120.00", productId: 101 },
      { level: 2, amount: "30.00", productId: 101 },
      { level: 3, amount: "20.00", productId: 101 },
      { level: 4, amount: "20.00", productId: 101 },
      { level: 1, amount: "240.00", productId: 102 },
      { level: 2, amount: "60.00", productId: 102 },
      { level: 3, amount: "40.00", productId: 102 },
      { level: 4, amount: "30.00", productId: 102 },
    ],
  );
  assert.equal(accounts.get(20)?.totalEarnings, "360.00");
  assert.equal(accounts.get(30)?.totalEarnings, "90.00");
  assert.equal(accounts.get(40)?.totalEarnings, "60.00");
  assert.equal(accounts.get(50)?.totalEarnings, "50.00");
  assert.equal(accounts.get(60)?.totalEarnings, "0");
});
