import assert from "node:assert/strict";
import test from "node:test";
import { createPreviewTestApiHandler, createPreviewTestApiResponse } from "./preview-test-session";

test("test session supplies synthetic member and admin identities", async () => {
  const memberResponse = await createPreviewTestApiResponse("member", "/api/auth/me", "GET");
  const adminResponse = await createPreviewTestApiResponse("admin", "/api/auth/me", "GET");
  const member = (await memberResponse.json()).user;
  const admin = (await adminResponse.json()).user;

  assert.equal(member.email, "member.preview@example.test");
  assert.equal(member.isAdmin, false);
  assert.equal(admin.email, "admin.preview@example.test");
  assert.equal(admin.isAdmin, true);
});

test("read-only fixtures cover account, product, history and admin views", async () => {
  const endpoints = [
    "/api/user/products",
    "/api/user/income-summary",
    "/api/products",
    "/api/history/all",
    "/api/admin/stats",
    "/api/admin/products/all",
    "/api/admin/currency-migration/summary",
    "/api/admin/users",
    "/api/admin/settings",
    "/api/admin/channels",
    "/api/admin/users/9001/team",
    "/api/admin/users/9001/products",
    "/api/admin/users/9001/legacy-currency",
  ];

  for (const endpoint of endpoints) {
    const response = await createPreviewTestApiResponse("admin", endpoint, "GET");
    assert.equal(response.status, 200, endpoint);
    assert.equal(response.headers.get("X-Preview-Test-Fixture"), "read-only-fixture");
  }

  const purchasedProductsResponse = await createPreviewTestApiResponse("member", "/api/user/products", "GET");
  const purchasedProducts = await purchasedProductsResponse.json();
  assert.equal(purchasedProducts[0].earningsMode, "daily_collectible_24h");
  assert.equal(purchasedProducts[0].collectibleAmount, "0.25");
});

test("member screens can show empty product and history responses", async () => {
  const handleRequest = createPreviewTestApiHandler("member", {
    empty: ["history", "products"],
  });

  for (const endpoint of ["/api/products", "/api/history/all"]) {
    const response = handleRequest(endpoint, "GET");
    assert.equal(response.status, 200, endpoint);
    assert.deepEqual(await response.json(), [], endpoint);
  }

  const defaultProducts = await createPreviewTestApiResponse("member", "/api/products", "GET");
  const defaultHistory = await createPreviewTestApiResponse("member", "/api/history/all", "GET");
  assert.equal((await defaultProducts.json()).length, 1);
  assert.equal((await defaultHistory.json()).length, 2);
});

test("a simulated member-screen error is visible once and a retry succeeds", async () => {
  for (const endpoint of ["/api/products", "/api/history/all"]) {
    const handleRequest = createPreviewTestApiHandler("member", {
      failOnce: [endpoint === "/api/products" ? "products" : "history"],
    });

    const failedResponse = handleRequest(endpoint, "GET");
    assert.equal(failedResponse.status, 503, endpoint);
    assert.equal(failedResponse.headers.get("X-Preview-Test-Fixture"), "simulated-error");
    assert.match((await failedResponse.json()).message, /simulé/);

    const retryResponse = handleRequest(endpoint, "GET");
    assert.equal(retryResponse.status, 200, endpoint);
    assert.equal(retryResponse.headers.get("X-Preview-Test-Fixture"), "read-only-fixture");
    assert.ok(Array.isArray(await retryResponse.json()), endpoint);
  }
});

test("admin demo views return clearly identifiable fake data", async () => {
  const usersResponse = await createPreviewTestApiResponse("admin", "/api/admin/users", "GET");
  const users = await usersResponse.json();
  assert.equal(users.total, 1);
  assert.equal(users.users[0].email, "member.preview@example.test");

  const settingsResponse = await createPreviewTestApiResponse("admin", "/api/admin/settings", "GET");
  const settings = await settingsResponse.json();
  assert.equal(settings.maintenanceMode, "false");
  assert.equal(settings.westpayWebhookSecret, "");

  const channelsResponse = await createPreviewTestApiResponse("admin", "/api/admin/channels", "GET");
  const channels = await channelsResponse.json();
  assert.equal(channels[0].id, 9901);
  assert.match(channels[0].redirectUrl, /\.test\//);
});

test("unknown API views fail closed with a clear missing-fixture response", async () => {
  const response = await createPreviewTestApiResponse("admin", "/api/admin/unconfigured-view", "GET");
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("X-Preview-Test-Fixture"), "missing-fixture");
  assert.match((await response.json()).message, /Aucune donnée de test définie/);
});

test("all API writes are blocked in the preview test session", async () => {
  const handleRequest = createPreviewTestApiHandler("admin");
  const operations = [
    ["POST", "/api/deposits"],
    ["POST", "/api/withdrawals"],
    ["POST", "/api/products/901/purchase"],
    ["POST", "/api/user/products/9902/collect"],
    ["PUT", "/api/admin/products/901"],
    ["PATCH", "/api/admin/settings"],
    ["POST", "/api/admin/channels"],
    ["PATCH", "/api/admin/channels/9901"],
    ["DELETE", "/api/admin/channels/9901"],
    ["POST", "/api/admin/users/9001/toggle-admin"],
    ["DELETE", "/api/admin/users/9001"],
    ["DELETE", "/api/admin/products/901"],
  ];

  for (const [method, endpoint] of operations) {
    const response = handleRequest(endpoint, method);
    assert.equal(response.status, 405, `${method} ${endpoint}`);
    assert.equal(response.headers.get("X-Preview-Test-Fixture"), "blocked-write");
  }
});
