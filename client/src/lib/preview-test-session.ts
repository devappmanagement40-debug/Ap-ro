import type { User } from "@shared/schema";
import { getPreviewTestRole, setPreviewTestSession, type PreviewTestRole } from "./preview-test-state";

const TEST_SESSION_PARAM = "__testSession";
const TEST_EMPTY_PARAM = "__testEmpty";
const TEST_ERROR_PARAM = "__testError";
const TEST_SESSION_ROLES: readonly PreviewTestRole[] = ["member", "admin"];
type PreviewTestView = "history" | "products";

const VIEW_PATHS: Record<PreviewTestView, string> = {
  history: "/api/history/all",
  products: "/api/products",
};

const fixtureUser = (role: PreviewTestRole): User =>
  ({
    id: role === "admin" ? 9002 : 9001,
    fullName: role === "admin" ? "Compte de test administrateur" : "Compte de test membre",
    email: role === "admin" ? "admin.preview@example.test" : "member.preview@example.test",
    phone: "",
    country: "US",
    referralCode: role === "admin" ? "TESTADMIN" : "TESTMEMBER",
    balanceUsdt: "125.50000000",
    totalEarningsUsdt: "17.25000000",
    isAdmin: role === "admin",
    isSuperAdmin: role === "admin",
    isAdminPasswordRequired: false,
    isBanned: false,
  }) as User;

const productFixture = {
  id: 901,
  name: "Produit de démonstration",
  productType: "stability",
  market: "international",
  currency: "USDT",
  price: "10.00",
  dailyEarnings: "0.25",
  cycleDays: 40,
  totalReturn: "20.00",
  imageUrl: null,
  isActive: true,
  isUnavailable: false,
  stockPercentage: 25,
  maxOwned: 0,
  requiredVipLevel: 0,
};

const collectibleProductFixture = {
  id: 9902,
  productId: productFixture.id,
  purchasedAt: "2026-11-28T12:00:00.000Z",
  lastEarningDate: "2026-11-28T12:00:00.000Z",
  daysRemaining: 39,
  totalEarned: "0.25",
  pendingEarnings: "0.25",
  collectibleAmount: "0.25",
  earningsMode: "daily_collectible_24h",
  canCollect: true,
  assignedByAdmin: false,
  nextCollectionAt: "2026-11-29T12:00:00.000Z",
  status: "active",
  product: productFixture,
};

const userFixture = {
  ...fixtureUser("member"),
  createdAt: "2026-01-10T12:00:00.000Z",
  referredBy: null,
  isWithdrawalBlocked: false,
  isPromoter: false,
  mustInviteToWithdraw: false,
  mustResetTransactionPassword: false,
  hasTransactionPassword: true,
  level1Count: 1,
  level2Count: 0,
  level3Count: 0,
  level4Count: 0,
  totalCommission: 2.5,
  referrerName: null,
};

const settingsFixture: Record<string, string> = {
  supportLink: "https://example.test/support",
  supportType: "telegram",
  supportLabel: "Support de démonstration",
  support2Link: "",
  support2Type: "telegram",
  support2Label: "",
  channelLink: "https://example.test/channel",
  channelType: "telegram",
  channelLabel: "Canal de démonstration",
  groupLink: "",
  groupType: "telegram",
  groupLabel: "",
  popupButtonLabel: "Voir la démonstration",
  floatingSupportTarget: "support1",
  supportEnabled: "true",
  support2Enabled: "false",
  channelEnabled: "true",
  groupEnabled: "false",
  minDepositUsdt: "1",
  depositPresetAmountsUsdt: "10,25,50",
  minWithdrawalUsdt: "0.5",
  withdrawalFees: "3",
  maxWithdrawalUsdt: "1000",
  withdrawalEnabled: "true",
  maxWithdrawalsPerDay: "3",
  withdrawalInstructions: "Instructions fictives de démonstration.",
  withdrawalDays: "1,2,3,4,5",
  withdrawalStartHour: "9",
  withdrawalEndHour: "17",
  level1Commission: "10",
  level2Commission: "5",
  withdrawalMode: "manual",
  maintenanceMode: "false",
  westpayMerchantSlug: "",
  westpayWebhookSecret: "",
  westpayApiKey_CI: "",
  westpayApiKey_BF: "",
  westpayApiKey_BJ: "",
  westpayApiKey_TG: "",
  westpayApiKey_CM: "",
  westpayApiKey_ML: "",
};

const channelFixtures = [
  {
    id: 9901,
    name: "Canal de démonstration",
    redirectUrl: "https://example.test/payment",
    isApi: false,
    isActive: true,
  },
];

const fixtures: Record<string, unknown> = {
  "/api/user/products": [collectibleProductFixture],
  "/api/user/income-summary": {
    productEarningsUsdt: 17.25,
    teamEarningsUsdt: 2.5,
  },
  "/api/products": [{ ...productFixture, isOwned: false, ownedCount: 0 }],
  "/api/history/all": [
    {
      id: "test-deposit-1",
      category: "deposit",
      amount: "12.50",
      amountUsdt: "12.50",
      currency: "USDT",
      status: "approved",
      description: "Donnée de démonstration",
      createdAt: "2026-01-15T12:00:00.000Z",
      extra: { fees: null, netAmount: null, paymentMethod: "Démonstration", reference: "TEST-ONLY" },
    },
    {
      id: "test-withdrawal-1",
      category: "withdrawal",
      amount: "2.00",
      amountUsdt: "2.00",
      currency: "USDT",
      status: "pending",
      description: "Donnée de démonstration",
      createdAt: "2026-01-16T12:00:00.000Z",
    },
  ],
  "/api/admin/stats": {
    totalUsers: 3,
    todayUsers: 1,
    periodUsers: 3,
    totalDeposits: 12.5,
    todayDeposits: 0,
    periodDeposits: 12.5,
    pendingDeposits: 0,
    pendingDepositsCount: 0,
    totalWithdrawals: 0,
    todayWithdrawals: 0,
    periodWithdrawals: 0,
    pendingWithdrawals: 2,
    pendingWithdrawalsCount: 1,
    usersWithProducts: 1,
    totalBalance: 125.5,
    totalEarnings: 17.25,
    totalActiveProducts: 1,
    totalCommissions: 0,
  },
  "/api/admin/products/all": [productFixture],
  "/api/admin/currency-migration/summary": { activeCount: 0 },
  "/api/admin/users": {
    users: [userFixture],
    total: 1,
    page: 1,
    limit: 50,
    totalPages: 1,
  },
  "/api/admin/settings": settingsFixture,
  "/api/admin/channels": channelFixtures,
};

export function createPreviewTestApiResponse(
  role: PreviewTestRole,
  pathname: string,
  method: string,
): Response {
  if (method.toUpperCase() !== "GET") {
    return Response.json(
      { message: "Mode de test : les opérations de modification sont désactivées." },
      { status: 405, headers: { "X-Preview-Test-Fixture": "blocked-write" } },
    );
  }

  if (pathname === "/api/auth/me") {
    return Response.json(
      { user: fixtureUser(role) },
      { headers: { "X-Preview-Test-Fixture": "authenticated-user" } },
    );
  }

  if (Object.hasOwn(fixtures, pathname)) {
    return Response.json(fixtures[pathname], {
      headers: { "X-Preview-Test-Fixture": "read-only-fixture" },
    });
  }

  const userDetailMatch = pathname.match(/^\/api\/admin\/users\/\d+\/(team|products|legacy-currency)$/);
  if (userDetailMatch) {
    const detailFixtures: Record<string, unknown> = {
      team: {
        level1: [],
        level2: [],
        level3: [],
        level4: [],
        totalLevel1Invested: 0,
        totalLevel2Invested: 0,
        totalLevel3Invested: 0,
        totalLevel4Invested: 0,
      },
      products: [],
      "legacy-currency": {
        migratedAt: null,
        depositCreditUsdt: null,
        earningsCreditUsdt: null,
      },
    };
    return Response.json(detailFixtures[userDetailMatch[1]], {
      headers: { "X-Preview-Test-Fixture": "read-only-fixture" },
    });
  }

  return Response.json(
    { message: `Aucune donnée de test définie pour ${pathname}.` },
    { status: 404, headers: { "X-Preview-Test-Fixture": "missing-fixture" } },
  );
}

export function createPreviewTestApiHandler(
  role: PreviewTestRole,
  options: { empty?: readonly PreviewTestView[]; failOnce?: readonly PreviewTestView[] } = {},
): (pathname: string, method: string) => Response {
  const emptyViews = new Set(options.empty ?? []);
  const pendingFailures = new Set(options.failOnce ?? []);

  return (pathname, method) => {
    const view = (Object.keys(VIEW_PATHS) as PreviewTestView[])
      .find((candidate) => VIEW_PATHS[candidate] === pathname);

    if (method.toUpperCase() === "GET" && view && pendingFailures.delete(view)) {
      return Response.json(
        { message: "Échec de chargement simulé. Réessayez." },
        { status: 503, headers: { "X-Preview-Test-Fixture": "simulated-error" } },
      );
    }

    if (method.toUpperCase() === "GET" && view && emptyViews.has(view)) {
      return Response.json([], {
        headers: { "X-Preview-Test-Fixture": "read-only-fixture" },
      });
    }

    return createPreviewTestApiResponse(role, pathname, method);
  };
}

function parsePreviewTestViews(value: string | null): PreviewTestView[] {
  if (!value) return [];
  return value.split(",").filter((item): item is PreviewTestView => item === "history" || item === "products");
}

export function installPreviewTestApi(): void {
  const value = typeof window === "undefined"
    ? null
    : new URLSearchParams(window.location.search).get(TEST_SESSION_PARAM);
  const role = TEST_SESSION_ROLES.includes(value as PreviewTestRole) ? value as PreviewTestRole : null;
  if (!role || typeof window === "undefined") return;
  setPreviewTestSession(role, fixtureUser(role));
  const params = new URLSearchParams(window.location.search);
  const handleApiRequest = createPreviewTestApiHandler(role, {
    empty: parsePreviewTestViews(params.get(TEST_EMPTY_PARAM)),
    failOnce: parsePreviewTestViews(params.get(TEST_ERROR_PARAM)),
  });

  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const requestUrl = input instanceof Request ? input.url : String(input);
    const url = new URL(requestUrl, window.location.origin);
    if (!url.pathname.startsWith("/api/")) return originalFetch(input, init);

    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    return handleApiRequest(url.pathname, method);
  };
}
