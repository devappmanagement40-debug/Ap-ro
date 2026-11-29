import assert from "node:assert/strict";
import test from "node:test";
import { NowPaymentsSDK } from "@nowpaymentsio/nowpayments-sdk-nodejs";
import {
  assessNowPaymentsDeposit,
  buildNowPaymentsDirectPaymentPayload,
  getNowPaymentsDepositMinimumQuery,
  convertXofToUsdt,
  getConfiguredAppUrlInfo,
  getExactStablecoinPayAmount,
  getNowPaymentsUsdtCreditAmount,
  getNowPaymentsCallbackUrl,
  resolveNowPaymentsDepositMinimumUsdt,
  isSupportedNowPaymentsDepositCurrency,
  isNowPaymentsVerificationCode,
  isWithdrawalProcessingAvailable,
  NowPaymentsPayoutError,
  normalizeWithdrawalMode,
  nextWithdrawalStatusFromPayoutIpn,
  shouldReconcileNowPaymentsPayoutError,
} from "./nowpayments";
import {
  DEFAULT_MIN_DEPOSIT_USDT,
  parseXofPerUsdt,
} from "@shared/financial-settings";
import { INTERNATIONAL_CRYPTO_METHODS } from "@shared/international-crypto";
import { isSupportedNowPaymentsInternationalCurrency } from "./nowpayments";

test("manual USDT withdrawals do not require NOWPayments; semi-automatic withdrawals do", () => {
  assert.equal(isWithdrawalProcessingAvailable("manual", false), true);
  assert.equal(isWithdrawalProcessingAvailable(undefined, false), true);
  assert.equal(isWithdrawalProcessingAvailable("semi_auto", false), false);
  assert.equal(isWithdrawalProcessingAvailable("semi_auto", true), true);
});

test("converts the requested XOF deposit into the exact USDT payment amount", () => {
  assert.equal(convertXofToUsdt(500), 1);
  assert.equal(convertXofToUsdt(1000), 2);
  assert.equal(convertXofToUsdt(2500), 5);
  assert.equal(convertXofToUsdt(3500), 7);
  assert.equal(convertXofToUsdt(1500, 750), 2);
  assert.throws(() => convertXofToUsdt(0), RangeError);
  assert.throws(() => convertXofToUsdt(500.5), RangeError);
  assert.throws(() => convertXofToUsdt(1000, 0), RangeError);
  assert.equal(parseXofPerUsdt("500"), 500);
  assert.equal(parseXofPerUsdt("0"), null);
});

test("only permits USDT BEP20 for new crypto deposits", () => {
  assert.equal(isSupportedNowPaymentsDepositCurrency("usdtbsc"), true);
  assert.equal(isSupportedNowPaymentsDepositCurrency("USDTBSC"), true);
  assert.equal(isSupportedNowPaymentsDepositCurrency("usdttrc20"), false);
  assert.equal(isSupportedNowPaymentsDepositCurrency("eth"), false);
  assert.equal(isSupportedNowPaymentsDepositCurrency(undefined), false);
});

test("accepts exactly the configured international deposit networks", () => {
  assert.deepEqual(
    INTERNATIONAL_CRYPTO_METHODS.map((method) => method.label),
    [
      "BEP20-USDT",
      "BEP20-USDC",
      "BNB",
      "TRC20-USDT",
      "TRC20-TRX",
      "ETH",
      "ETH-USDT",
      "ETH-USDC",
      "ETH-PYUSD",
      "POLYGON",
      "POLYGON-USDT",
      "POLYGON-USDC",
    ],
  );
  for (const method of INTERNATIONAL_CRYPTO_METHODS) {
    assert.equal(isSupportedNowPaymentsInternationalCurrency(method.code), true, method.label);
  }
  assert.equal(isSupportedNowPaymentsInternationalCurrency("random-network"), false);
});

test("fixes exact send amounts for stablecoin networks and quotes other assets", () => {
  for (const method of INTERNATIONAL_CRYPTO_METHODS) {
    const exactAmount = getExactStablecoinPayAmount(method.token, 300);
    if (["USDT", "USDC", "PYUSD"].includes(method.token)) {
      assert.equal(exactAmount, 300, method.label);
    } else {
      assert.equal(exactAmount, undefined, method.label);
    }
  }
});

test("sets the request amount to the larger account or provider minimum", () => {
  assert.equal(DEFAULT_MIN_DEPOSIT_USDT, "10");
  assert.equal(resolveNowPaymentsDepositMinimumUsdt(1, 2.25), 2.25);
  assert.equal(resolveNowPaymentsDepositMinimumUsdt(5, 2.25), 5);
  assert.throws(() => resolveNowPaymentsDepositMinimumUsdt(0, 2.25), RangeError);
  assert.throws(() => resolveNowPaymentsDepositMinimumUsdt(1, Number.NaN), RangeError);
});

test("requests the minimum for the USDT settlement pair with an explicit USD equivalent", () => {
  assert.deepEqual(getNowPaymentsDepositMinimumQuery("eth"), {
    currency_from: "eth",
    currency_to: "usdtbsc",
    fiat_equivalent: "usd",
    is_fee_paid_by_user: false,
  });
});

test("converts actual NOWPayments receipts into the USDT ledger amount", () => {
  assert.equal(
    getNowPaymentsUsdtCreditAmount({
      payCurrency: "usdtbsc",
      actuallyPaid: "12",
      actuallyPaidAtFiat: "11.52",
    }),
    "12.00000000",
  );
  assert.equal(
    getNowPaymentsUsdtCreditAmount({
      payCurrency: "bnbbsc",
      actuallyPaid: "0.025",
      actuallyPaidAtFiat: "14.75",
    }),
    "14.75000000",
  );
  assert.equal(
    getNowPaymentsUsdtCreditAmount({
      payCurrency: "usdcbsc",
      actuallyPaid: "14.75",
      actuallyPaidAtFiat: "14.74",
    }),
    "14.74000000",
  );
  assert.equal(
    getNowPaymentsUsdtCreditAmount({
      payCurrency: "eth",
      actuallyPaid: "0.001",
      actuallyPaidAtFiat: null,
    }),
    undefined,
  );
  assert.equal(
    getNowPaymentsUsdtCreditAmount({
      payCurrency: "unsupported",
      actuallyPaid: "3",
      actuallyPaidAtFiat: "3",
    }),
    undefined,
  );
});

test("uses USD only as the internal quote and fixes the requested stablecoin send amount", () => {
  const request = buildNowPaymentsDirectPaymentPayload({
    amount: 300,
    priceCurrency: "usd",
    payCurrency: "usdtbsc",
    payAmount: 300,
    orderId: "deposit-test",
    description: "Dépôt DIAMANT en USDT",
  }, "https://example.com/api/nowpayments/ipn");

  assert.equal(request.amount, 300);
  assert.equal(request.currency, "usd");
  assert.equal(request.payCurrency, "usdtbsc");
  assert.equal(request.payAmount, 300);
  assert.equal(request.feePaidByUser, false);
});

test("skips only the SDK's duplicate payment preflight when the route already checked the minimum", () => {
  const request = buildNowPaymentsDirectPaymentPayload({
    amount: 300,
    priceCurrency: "usd",
    payCurrency: "usdtbsc",
    payAmount: 300,
    skipPreflight: true,
    orderId: "deposit-test-preflight",
    description: "Dépôt DIAMANT en USDT",
  }, "https://example.com/api/nowpayments/ipn");

  assert.equal(request.skipPreflight, true);
});

test("SDK skipPreflight sends only the payment request and omits the SDK-only flag", async () => {
  const requests: Array<{ url: string; body: Record<string, unknown> }> = [];
  const sdk = new NowPaymentsSDK({
    apiKey: "test-key",
    fetch: async (input, init) => {
      requests.push({
        url: String(input),
        body: JSON.parse(String(init?.body)) as Record<string, unknown>,
      });
      return new Response(JSON.stringify({
        payment_id: "test-payment",
        pay_address: "test-address",
        pay_amount: 2,
        pay_currency: "usdtbsc",
      }), { status: 200, headers: { "content-type": "application/json" } });
    },
  });

  await sdk.createDirectPayment({
    amount: 2,
    currency: "usd",
    payCurrency: "usdtbsc",
    payAmount: 2,
    skipPreflight: true,
    ipnCallbackUrl: "https://example.invalid/api/nowpayments/ipn",
  });

  assert.equal(requests.length, 1);
  assert.equal(new URL(requests[0].url).pathname, "/v1/payment");
  assert.equal(requests[0].body.pay_currency, "usdtbsc");
  assert.equal("skipPreflight" in requests[0].body, false);
});

test("lets NOWPayments quote the selected non-stablecoin amount", () => {
  const request = buildNowPaymentsDirectPaymentPayload({
    amount: 300,
    priceCurrency: "usd",
    payCurrency: "bnbbsc",
    orderId: "deposit-test-bnb",
    description: "Dépôt DIAMANT en USDT",
  }, "https://example.com/api/nowpayments/ipn");

  assert.equal(request.amount, 300);
  assert.equal(request.currency, "usd");
  assert.equal(request.payCurrency, "bnbbsc");
  assert.equal(request.payAmount, undefined);
  assert.equal(request.feePaidByUser, false);
});

test("reads the public payment callback URL from APP_URL", () => {
  const previousAppUrl = process.env.APP_URL;
  const previousPublicUrl = process.env.PUBLIC_URL;
  try {
    process.env.APP_URL = '"https://example.com"';
    process.env.PUBLIC_URL = "https://fallback.example.com";
    assert.equal(
      getNowPaymentsCallbackUrl(),
      "https://example.com/api/nowpayments/ipn",
    );
    assert.equal(getConfiguredAppUrlInfo()?.source, "APP_URL");
  } finally {
    if (previousAppUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previousAppUrl;
    if (previousPublicUrl === undefined) delete process.env.PUBLIC_URL;
    else process.env.PUBLIC_URL = previousPublicUrl;
  }
});

test("uses PUBLIC_URL when APP_URL is not valid", () => {
  const previousAppUrl = process.env.APP_URL;
  const previousPublicUrl = process.env.PUBLIC_URL;
  try {
    process.env.APP_URL = "http://invalid.example.com";
    process.env.PUBLIC_URL = "fallback.example.com";
    assert.equal(getConfiguredAppUrlInfo()?.source, "PUBLIC_URL");
    assert.equal(
      getNowPaymentsCallbackUrl(),
      "https://fallback.example.com/api/nowpayments/ipn",
    );
  } finally {
    if (previousAppUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previousAppUrl;
    if (previousPublicUrl === undefined) delete process.env.PUBLIC_URL;
    else process.env.PUBLIC_URL = previousPublicUrl;
  }
});

test("does not invent a public domain when URL variables are missing", () => {
  const previousAppUrl = process.env.APP_URL;
  const previousPublicUrl = process.env.PUBLIC_URL;
  try {
    delete process.env.APP_URL;
    delete process.env.PUBLIC_URL;
    assert.equal(getConfiguredAppUrlInfo(), undefined);
    assert.equal(getNowPaymentsCallbackUrl(), undefined);
  } finally {
    if (previousAppUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previousAppUrl;
    if (previousPublicUrl === undefined) delete process.env.PUBLIC_URL;
    else process.env.PUBLIC_URL = previousPublicUrl;
  }
});

test("credits only a finished NOWPayments deposit with the quoted asset and amount", () => {
  assert.equal(
    assessNowPaymentsDeposit({
      gatewayStatus: "finished",
      expectedAmount: "12.5",
      expectedCurrency: "usdtbsc",
      actuallyPaid: "12.5",
      payCurrency: "usdtbsc",
    }),
    "credit",
  );
});

test("credits a confirmed overpayment using the amount actually received", () => {
  assert.equal(
    assessNowPaymentsDeposit({
      gatewayStatus: "finished",
      expectedAmount: "10",
      expectedCurrency: "usdtbsc",
      actuallyPaid: "25",
      payCurrency: "usdtbsc",
      minimumCreditUsdt: "10",
      creditAmountUsdt: "25.00000000",
    }),
    "credit",
  );
  assert.equal(
    getNowPaymentsUsdtCreditAmount({
      payCurrency: "usdtbsc",
      actuallyPaid: "25",
      actuallyPaidAtFiat: "24.50",
    }),
    "25.00000000",
  );
});

test("credits the received USDT-equivalent only after it meets the minimum", () => {
  const base = {
    gatewayStatus: "finished",
    expectedAmount: "0.04",
    expectedCurrency: "bnbbsc",
    actuallyPaid: "0.04",
    payCurrency: "bnbbsc",
  };
  assert.equal(
    assessNowPaymentsDeposit({
      ...base,
      minimumCreditUsdt: "1.5",
      creditAmountUsdt: "1.50000000",
    }),
    "credit",
  );
  assert.equal(
    assessNowPaymentsDeposit({
      ...base,
      minimumCreditUsdt: "1.5",
      creditAmountUsdt: "1.49999998",
    }),
    "review",
  );
  assert.equal(
    assessNowPaymentsDeposit({
      ...base,
      minimumCreditUsdt: "1.5",
      creditAmountUsdt: null,
    }),
    "review",
  );
});

test("keeps partial, underpaid, and wrong-asset deposits for review", () => {
  const base = {
    expectedAmount: "12.5",
    expectedCurrency: "usdtbsc",
    actuallyPaid: "12.4",
    payCurrency: "usdtbsc",
  };
  assert.equal(assessNowPaymentsDeposit({ ...base, gatewayStatus: "partially_paid" }), "review");
  assert.equal(assessNowPaymentsDeposit({ ...base, gatewayStatus: "finished" }), "review");
  assert.equal(
    assessNowPaymentsDeposit({ ...base, actuallyPaid: "12.5", payCurrency: "trx", gatewayStatus: "finished" }),
    "review",
  );
});

test("tracks non-final statuses without changing the balance", () => {
  assert.equal(
    assessNowPaymentsDeposit({
      gatewayStatus: "confirming",
      expectedAmount: "12.5",
      expectedCurrency: "usdtbsc",
      actuallyPaid: "12.5",
      payCurrency: "usdtbsc",
    }),
    "tracking",
  );
});

test("maps legacy auto settings to explicit semi-automatic mode", () => {
  assert.equal(normalizeWithdrawalMode("manual"), "manual");
  assert.equal(normalizeWithdrawalMode("auto"), "semi_auto");
  assert.equal(normalizeWithdrawalMode("semi_auto"), "semi_auto");
});

test("requires a six-digit 2FA code before a payout can be verified", () => {
  assert.equal(isNowPaymentsVerificationCode("123456"), true);
  assert.equal(isNowPaymentsVerificationCode("12345"), false);
  assert.equal(isNowPaymentsVerificationCode("12a456"), false);
});

test("does not let an out-of-order payout IPN bypass pending 2FA", () => {
  assert.equal(nextWithdrawalStatusFromPayoutIpn("pending_2fa", "waiting"), "pending_2fa");
  assert.equal(nextWithdrawalStatusFromPayoutIpn("pending_2fa", "processing"), "pending_2fa");
  assert.equal(nextWithdrawalStatusFromPayoutIpn("processing", "finished"), "approved");
  assert.equal(nextWithdrawalStatusFromPayoutIpn("processing", "failed"), "failed");
});

test("keeps terminal payout states absorbing when delayed IPNs arrive", () => {
  assert.equal(nextWithdrawalStatusFromPayoutIpn("approved", "waiting"), "approved");
  assert.equal(nextWithdrawalStatusFromPayoutIpn("approved", "failed"), "approved");
  assert.equal(nextWithdrawalStatusFromPayoutIpn("failed", "finished"), "failed");
});

test("moves ambiguous payout request failures to reconciliation instead of retrying", () => {
  assert.equal(
    shouldReconcileNowPaymentsPayoutError(
      new NowPaymentsPayoutError("timeout", true),
    ),
    true,
  );
  assert.equal(
    shouldReconcileNowPaymentsPayoutError(
      new NowPaymentsPayoutError("invalid verification code", false),
    ),
    false,
  );
});