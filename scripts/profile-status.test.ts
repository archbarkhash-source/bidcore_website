import test from "node:test";
import assert from "node:assert/strict";
import { profileStatus } from "../src/lib/profile-status";

const empty = { companyType: null, city: null, trades: [], website: null, about: null, listed: true };
const full = { companyType: "PMC", city: "Chennai", trades: ["Civil"], website: "https://a.in", about: "x", listed: true };
const contact = { contactName: "A", designation: "B" };

test("an empty profile is 0%, a full and listed one 100%", () => {
  assert.equal(profileStatus(empty, null, false).percent, 0);
  assert.equal(profileStatus(full, contact, true).percent, 100);
});

test("what is missing is named", () => {
  const s = profileStatus({ ...full, website: null }, { contactName: "A", designation: null }, false);
  assert.deepEqual(s.items.filter((i) => !i.done).map((i) => i.label), ["Contact person", "Website", "Listed in Find Contractors"]);
  assert.equal(s.percent, 57);
});

test("choosing not to be listed does not lower the score", () => {
  assert.equal(profileStatus({ ...full, listed: false }, contact, false).percent, 100);
});
