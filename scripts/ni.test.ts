// Unit tests for the Network Intelligence gateway's pure rules (no database, no network). Run: npm run test:ni
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { test } from "node:test";
import { NETWORK_INTEL, featuresOf, networkIntelEntitled } from "../src/lib/ni-core";
import { verifyLicence } from "../src/lib/software-licence-core";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const KEYS = { "bidcore-tender-connect": { pem: publicKey.export({ type: "spki", format: "pem" }).toString() } };
const MACHINE = "AAAA-BBBB-CCCC-DDDD-EEEE";
const NOW = Date.parse("2026-12-05T00:00:00Z");

function licence(features: unknown) {
  const payload: Record<string, unknown> = { licenseId: "BC-NI0001", product: "bidcore-tender-connect", licensee: "Bidcore", email: "owner@example.com", issuedAt: "2026-12-01T00:00:00Z", expiresAt: "2027-03-01T00:00:00Z" };
  if (features !== undefined) payload.features = features;
  const bytes = Buffer.from(JSON.stringify(payload));
  return { format: 1, payload: bytes.toString("base64url"), signature: sign(null, bytes, privateKey).toString("base64url") };
}

function featuresFromLicence(f: unknown): string[] {
  const r = verifyLicence(licence(f), MACHINE, NOW, KEYS);
  assert.equal(r.ok, true);
  return r.ok ? featuresOf(r.payload) : [];
}

test("only the signed features list counts, and only strings in it", () => {
  assert.deepEqual(featuresFromLicence(["all", "network-intel"]), ["all", "network-intel"]);
  assert.deepEqual(featuresFromLicence(undefined), []);
  assert.deepEqual(featuresFromLicence("network-intel"), []); // not a list
  assert.deepEqual(featuresFromLicence(["all", 7, null, { a: 1 }, "x".repeat(41)]), ["all"]);
});

test("`all` never implies network-intel", () => {
  const caller = { product: "bidcore-tender-connect", trial: false, features: featuresFromLicence(["all"]) };
  assert.equal(networkIntelEntitled(caller), false);
});

test("the signed feature opens it for the India programs only, never for a trial", () => {
  const f = [NETWORK_INTEL];
  assert.equal(networkIntelEntitled({ product: "bidcore-tender-connect", trial: false, features: f }), true);
  assert.equal(networkIntelEntitled({ product: "bidcore-india", trial: false, features: f }), true);
  assert.equal(networkIntelEntitled({ product: "bidcoreai-us", trial: false, features: f }), false);
  assert.equal(networkIntelEntitled({ product: "bidcore-takeoff-india", trial: false, features: f }), false);
  assert.equal(networkIntelEntitled({ product: "bidcore-tender-connect", trial: true, features: f }), false);
  assert.equal(networkIntelEntitled({ product: "bidcore-tender-connect", trial: false, features: null }), false);
  assert.equal(networkIntelEntitled({ product: "bidcore-tender-connect", trial: false }), false);
});

test("a licence edited to add the feature no longer verifies", () => {
  const l = licence(["all"]);
  const edited = Buffer.from(Buffer.from(l.payload, "base64url").toString().replace('["all"]', '["all","network-intel"]'));
  const r = verifyLicence({ ...l, payload: edited.toString("base64url") }, MACHINE, NOW, KEYS);
  assert.equal(r.ok, false);
});
