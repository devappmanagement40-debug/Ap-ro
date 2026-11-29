import test from "node:test";
import assert from "node:assert/strict";
import {
  apiRequest,
  errorMessageFromResponse,
  queryClient,
  shouldRefreshAdminAfterUncertainWrite,
} from "./queryClient";
import { ApiNetworkError } from "./api-network-error";

const htmlError = `<!DOCTYPE html><html lang="en"><head><title>500 Internal Server Error</title></head><body>Internal Server Error</body></html>`;

test("hides a proxy HTML error page even when it claims to be JSON", () => {
  const message = errorMessageFromResponse(
    htmlError,
    "application/json",
    500,
    "Internal Server Error",
  );

  assert.equal(
    message,
    "Le serveur a renvoyé une erreur (500). Réessayez dans quelques instants.",
  );
  assert.equal(message.includes("<html"), false);
});

test("hides HTML error pages when the proxy omits its content type", () => {
  assert.equal(
    errorMessageFromResponse(htmlError, "", 500),
    "Le serveur a renvoyé une erreur (500). Réessayez dans quelques instants.",
  );
});

test("keeps useful JSON API validation messages", () => {
  assert.equal(
    errorMessageFromResponse(
      JSON.stringify({ message: "Vous devez atteindre le niveau VIP 2." }),
      "application/json",
      400,
    ),
    "Vous devez atteindre le niveau VIP 2.",
  );
});

test("refreshes admin state only after an uncertain admin write", () => {
  const interruptedWrite = new ApiNetworkError(true);
  assert.equal(shouldRefreshAdminAfterUncertainWrite("/api/admin/settings", "POST", interruptedWrite), true);
  assert.equal(shouldRefreshAdminAfterUncertainWrite("/api/admin/settings", "GET", interruptedWrite), false);
  assert.equal(shouldRefreshAdminAfterUncertainWrite("/api/users/me", "POST", interruptedWrite), false);
  assert.equal(shouldRefreshAdminAfterUncertainWrite("/api/admin/settings", "POST", new Error("validation")), false);
});

test("an interrupted admin write is not replayed and its cached views are invalidated", async () => {
  const originalFetch = globalThis.fetch;
  const queryKey = ["/api/admin/test-recovery"];
  let requestCount = 0;
  queryClient.setQueryData(queryKey, { stale: true });
  globalThis.fetch = async () => {
    requestCount += 1;
    throw new TypeError("Failed to fetch");
  };

  try {
    await assert.rejects(apiRequest("POST", "/api/admin/test-recovery", { value: 1 }), ApiNetworkError);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(requestCount, 1);
    assert.equal(queryClient.getQueryState(queryKey)?.isInvalidated, true);
  } finally {
    globalThis.fetch = originalFetch;
    queryClient.removeQueries({ queryKey, exact: true });
  }
});
