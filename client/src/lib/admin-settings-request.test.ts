import assert from "node:assert/strict";
import { test } from "node:test";
import { saveAdminSettings, settingsMatch } from "./admin-settings-request";
import { ApiNetworkError, fetchApi } from "./api-network-error";

test("readback requires every supplied setting, with no empty confirmation", () => {
  assert.equal(settingsMatch({ a: "true", b: "2" }, { a: true, b: 2 }), true);
  assert.equal(settingsMatch({ a: "new", b: "old" }, { a: "new", b: "new" }), false);
  assert.equal(settingsMatch({}, {}), false);
  assert.equal(settingsMatch({}, { missing: "" }), false);
});

test("interrupted settings saves are confirmed by reading, never by repeating the write", async (t) => {
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    calls.push(init.method || "GET");
    if (init.method === "POST") throw new TypeError("Failed to fetch");
    assert.equal(init.cache, "no-store");
    return Response.json({ title: "Saved" });
  });
  await saveAdminSettings({ title: "Saved" });
  assert.deepEqual(calls, ["POST", "GET"]);
});

test("partial or unverifiable saves remain unconfirmed", async (t) => {
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    if (init.method === "POST") throw new TypeError("NetworkError when attempting to fetch resource.");
    return Response.json({ a: "new", b: "old" });
  });
  await assert.rejects(saveAdminSettings({ a: "new", b: "new" }), ApiNetworkError);
});

test("validation failures are not hidden by readback", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json({ message: "Valeur invalide" }, { status: 400 });
  });
  await assert.rejects(saveAdminSettings({ a: "new" }), /Valeur invalide/);
  assert.equal(calls, 1);
});

test("a dropped response body can still be confirmed", async (t) => {
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    if (init.method === "POST") {
      const response = Response.json({ success: true });
      response.json = async () => { throw new TypeError("terminated"); };
      return response;
    }
    return Response.json({ title: "Saved" });
  });
  await saveAdminSettings({ key: "title", value: "Saved" });
});

test("a proxy HTML response with status 200 is not mistaken for a successful save", async (t) => {
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    if (init.method === "POST") return new Response("<html>Proxy error</html>");
    return Response.json({ title: "old" });
  });
  await assert.rejects(saveAdminSettings({ title: "Saved" }), ApiNetworkError);
});

test("offline reads and writes have distinct safe messages without retries", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    throw new TypeError("Failed to fetch");
  });
  await assert.rejects(fetchApi("/api/settings"), /Impossible de joindre le serveur/);
  await assert.rejects(fetchApi("/api/admin/home-video", { method: "POST" }), /peut-être abouti/);
  assert.equal(calls, 2);
});
