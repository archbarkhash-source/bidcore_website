import assert from "node:assert/strict";
import test from "node:test";
import { decodeReceivedCursor, encodeReceivedCursor } from "../src/lib/tc-received-core";

const id = "0b1f3c52-9d2e-4c1a-8f6b-2a7d5e9c1b34";
test("a received-invitations cursor survives a round trip and nothing else is accepted", () => {
  const c = { at: "2026-12-12T13:23:14.977837Z", id };
  assert.deepEqual(decodeReceivedCursor(encodeReceivedCursor(c)), c);
  assert.equal(decodeReceivedCursor(null), null);
  assert.equal(decodeReceivedCursor(""), null);
  for (const bad of ["x", Buffer.from("nope").toString("base64url"), Buffer.from(`2026-12-12T13:23:14.977837Z|not-a-uuid`).toString("base64url"), Buffer.from(`'; DROP TABLE x;--|${id}`).toString("base64url")]) {
    assert.equal(decodeReceivedCursor(bad), "bad", bad);
  }
});
