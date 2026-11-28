import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { registerPublicIndexingRoutes } from "./static";

test("robots.txt is minimal and the old sitemap URL is retired", async (t) => {
  const app = express();
  registerPublicIndexingRoutes(app);
  const server = app.listen(0);
  t.after(() => server.close());

  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const robotsResponse = await fetch(`${baseUrl}/robots.txt`);
  const robotsText = await robotsResponse.text();
  assert.equal(robotsResponse.status, 200);
  assert.equal(robotsText, "User-agent: *\nDisallow: /api/\n");
  assert.doesNotMatch(robotsText, /sitemap|investment|investissement/i);

  const sitemapResponse = await fetch(`${baseUrl}/sitemap.xml`);
  assert.equal(sitemapResponse.status, 410);
  assert.equal(await sitemapResponse.text(), "");
  assert.equal(sitemapResponse.headers.get("x-robots-tag"), "noindex, nofollow");
});
