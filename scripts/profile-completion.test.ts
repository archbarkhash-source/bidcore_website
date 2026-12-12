import assert from "node:assert/strict";
import { test } from "node:test";
import { COMPLETION_WEIGHTS_TOTAL, completion, type CompletionInput } from "../src/lib/profile-completion-core";

const empty: CompletionInput = { logo: false, cover: false, summary: null, phone: null, email: null, address: null, website: null, contactName: null, trades: 0, keywords: 0, state: null, pincode: null, businessDetails: false, products: 0 };

test("weights add up to 100, an empty profile is 0% and a full one 100%", () => {
  assert.equal(COMPLETION_WEIGHTS_TOTAL, 100);
  const none = completion(empty);
  assert.equal(none.percent, 0);
  assert.equal(none.missing.length, 13);
  const full = completion({ logo: true, cover: true, summary: "x".repeat(60), phone: "1", email: "a@b.in", address: "a", website: "w", contactName: "n", trades: 2, keywords: 3, state: "MH", pincode: "411001", businessDetails: true, products: 1 });
  assert.deepEqual(full, { percent: 100, missing: [] });
});

test("a short About does not count, and what is missing is named", () => {
  const c = completion({ ...empty, summary: "too short", phone: "9", email: "a@b.in", logo: true });
  assert.equal(c.percent, 26);
  assert.ok(c.missing.some((m) => m.key === "summary") && !c.missing.some((m) => m.key === "phone"));
});
