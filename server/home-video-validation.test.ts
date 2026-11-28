import assert from "node:assert/strict";
import test from "node:test";
import { getSafeHomeVideoExtension } from "./home-video-validation";

test("accepts MP4 only when the file header contains an ftyp box", () => {
  assert.equal(
    getSafeHomeVideoExtension("video/mp4", new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70])),
    ".mp4",
  );
  assert.equal(
    getSafeHomeVideoExtension("video/mp4", new Uint8Array([0, 0, 0, 24, 0, 0, 0, 0])),
    null,
  );
});

test("accepts WebM only when the EBML signature is present", () => {
  assert.equal(
    getSafeHomeVideoExtension("video/webm", new Uint8Array([0x1a, 0x45, 0xdf, 0xa3])),
    ".webm",
  );
  assert.equal(
    getSafeHomeVideoExtension("video/webm", new Uint8Array([0x00, 0x00, 0x00, 0x00])),
    null,
  );
});

test("rejects unsupported MIME types and mismatched signatures", () => {
  const mp4Header = new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70]);
  assert.equal(getSafeHomeVideoExtension("video/quicktime", mp4Header), null);
  assert.equal(getSafeHomeVideoExtension("video/webm", mp4Header), null);
});
