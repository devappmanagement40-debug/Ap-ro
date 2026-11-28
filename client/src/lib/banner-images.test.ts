import assert from "node:assert/strict";
import test from "node:test";
import { parseBannerImages } from "./banner-images";

test("legacy company banners are replaced by the current logo fallback", () => {
  const fallback = ["/axiom-group-favicon-192.png"];
  assert.deepEqual(
    parseBannerImages(JSON.stringify(["/uploads/diamant-stabiliser-01.jpg"]), fallback),
    fallback,
  );
});

test("configured banner lists keep current visuals and filter legacy images", () => {
  assert.deepEqual(
    parseBannerImages(
      JSON.stringify({
        version: 1,
        configured: true,
        images: ["/axiom-group-favicon-192.png", "/images/mining-team.jpg"],
      }),
      ["/axiom-group-favicon-192.png"],
    ),
    ["/axiom-group-favicon-192.png"],
  );
});
