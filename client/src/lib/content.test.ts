import assert from "node:assert/strict";
import test from "node:test";
import {
  formatSettingPlaceholders,
  getContent,
  getHomeAnnouncementBody,
  hasObsoletePaymentCopy,
  rebrandText,
} from "./content";

test("legacy brand names are updated at display time", () => {
  assert.equal(rebrandText("Bienvenue sur DIAMANT"), "Bienvenue sur Axiom");
});

test("legacy company copy falls back instead of being presented as Axiom", () => {
  assert.equal(
    getContent(
      { content_home_popupLine1: "DIAMANT, entreprise minière fondée en 2000." },
      "content_home_popupLine1",
      "Bienvenue sur la plateforme.",
    ),
    "Bienvenue sur la plateforme.",
  );
});

test("home announcement replaces stored legacy currency and payment-method copy", () => {
  const settings = {
    content_home_popupLine2: "Dépôts par Mobile Money et USDT BEP20.",
    content_home_popupLine3: "Minimum : 13 000 XOF.",
  };

  assert.equal(
    getContent(settings, "content_home_popupLine2", "Dépôts crypto en USDT uniquement."),
    "Dépôts crypto en USDT uniquement.",
  );
  assert.equal(
    getContent(settings, "content_home_popupLine3", "Minimum : {{minDeposit}} USDT."),
    "Minimum : {{minDeposit}} USDT.",
  );
});

test("home announcement displays all seven editable numbered lines in order", () => {
  const settings = Object.fromEntries([
    ["content_home_popupLine1", "Introduction modifiée"],
    ...Array.from({ length: 7 }, (_, index) => [
      `content_home_popupLine${index + 2}`,
      `Information ${index + 2} modifiée`,
    ]),
  ]);

  assert.deepEqual(getHomeAnnouncementBody(settings), {
    intro: "Introduction modifiée",
    lines: Array.from({ length: 7 }, (_, index) => `Information ${index + 2} modifiée`),
  });
});

test("home announcement resolves live deposit and withdrawal settings", () => {
  const body = getHomeAnnouncementBody({
    minDepositUsdt: "12",
    minWithdrawalUsdt: "0.5",
    withdrawalFees: "3",
    withdrawalStartHour: "10",
    withdrawalEndHour: "16",
    maxWithdrawalsPerDay: "4",
  });

  assert.match(body.lines[1], /12 USDT/);
  assert.match(body.lines[2], /0,50 USDT/);
  assert.match(body.lines[2], /3 %/);
  assert.match(body.lines[3], /10h à 16h/);
});

test("replaces withdrawal schedule placeholders with current settings", () => {
  assert.equal(
    formatSettingPlaceholders(
      "{{withdrawalStartHour}}:00–{{withdrawalEndHour}}:00; maximum {{maxWithdrawalsPerDay}}",
      { withdrawalStartHour: "8", withdrawalEndHour: "19", maxWithdrawalsPerDay: "3" },
    ),
    "8:00–19:00; maximum 3",
  );
});

test("financial CMS copy falls back when old payment methods are still saved", () => {
  assert.equal(
    getContent(
      { content_deposit_infoText: "Paiement via Wave ou Mobile Money." },
      "content_deposit_infoText",
      "Dépôts crypto USDT uniquement.",
    ),
    "Dépôts crypto USDT uniquement.",
  );
  assert.equal(
    getContent(
      { content_withdrawal_instruction5: "Choisissez un compte Mobile Money." },
      "content_withdrawal_instruction5",
      "Adresse USDT BEP20 uniquement.",
    ),
    "Adresse USDT BEP20 uniquement.",
  );
});

test("home popup keeps the configured withdrawal minimum to two decimal places", () => {
  assert.equal(
    formatSettingPlaceholders("Retrait minimum : {{minWithdrawal}} USDT.", {
      minWithdrawalUsdt: "0.5",
    }),
    "Retrait minimum : 0,50 USDT.",
  );
  assert.equal(
    formatSettingPlaceholders("Retrait minimum : {{minWithdrawal}} USDT.", undefined),
    "Retrait minimum : 0,50 USDT.",
  );
});

test("obsolete payment copy detection is case-insensitive and leaves USDT BEP20 copy alone", () => {
  assert.equal(hasObsoletePaymentCopy("Retrait FCFA"), true);
  assert.equal(hasObsoletePaymentCopy("Dépôt USDT BEP20"), false);
});
