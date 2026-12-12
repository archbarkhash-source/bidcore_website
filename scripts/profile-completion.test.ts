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
  assert.deepEqual(full, { percent: 100, missing: [], tips: [] });
});

test("suggestions: the biggest gain first, each in plain words, and they add up to what is missing", () => {
  const c = completion({ ...empty, phone: "9" });
  assert.equal(c.tips[0].key, "summary"); // About is worth the most
  assert.deepEqual(c.tips.map((t) => t.gain), [...c.tips.map((t) => t.gain)].sort((a, b) => b - a));
  assert.equal(c.tips.reduce((n, t) => n + t.gain, 0), 100 - c.percent);
  assert.ok(c.tips.every((t) => t.tip.length > 20 && !t.tip.includes("undefined")));
  assert.ok(!c.tips.some((t) => t.key === "phone"));
});

test("a short About does not count, and what is missing is named", () => {
  const c = completion({ ...empty, summary: "too short", phone: "9", email: "a@b.in", logo: true });
  assert.equal(c.percent, 26);
  assert.ok(c.missing.some((m) => m.key === "summary") && !c.missing.some((m) => m.key === "phone"));
});

import { NO_FILTER, companyFilterQuery, companyOrder, companyWhere, compareCompanies, matchesCompany, parseCompanyFilter } from "../src/lib/admin-companies-core";

test("admin company filter: a letter alone means names that start with it, the rest narrows by category, state and city", () => {
  const f = parseCompanyFilter(new URLSearchParams("q=r&type=EPC%20Contractor&state=Maharashtra&city=Pune&sort=name&letter=1"));
  assert.deepEqual(f, { q: "r", letter: "", type: "EPC Contractor", state: "Maharashtra", city: "Pune", sort: "name" });
  assert.equal(parseCompanyFilter({ sort: "nonsense", letter: "k" }).sort, "newest");
  assert.equal(parseCompanyFilter({ letter: "k" }).letter, "K");
  const w = companyWhere(f);
  assert.deepEqual(w.params, ["r%", "EPC Contractor", "Maharashtra", "Pune"]);
  assert.match(w.conditions[0], /^name ILIKE \$1 ESCAPE/);
  assert.deepEqual(companyWhere({ ...NO_FILTER, q: "100%_x" }).params, ["%100!%!_x%"]);
  assert.equal(companyWhere({ ...NO_FILTER, q: "pune" }).conditions[0].split("$1").length, 5); // the one value serves all four columns
  assert.deepEqual(companyWhere({ ...NO_FILTER, letter: "#" }).params, []);
  assert.match(companyOrder("name_desc"), /DESC/);
  assert.equal(companyFilterQuery({ q: "a", type: "", sort: "name" }, { below: "70" }), "q=a&sort=name&below=70");
});

test("the same filter and order for a list already loaded", () => {
  const rows = [
    { id: 1, name: "Rahangdale BuildForce", city: "Nagpur", state: "Maharashtra", type: "General Contractor" },
    { id: 2, name: "Space Arc Engineering", city: "Sahibabad", state: "Uttar Pradesh", type: "Supplier" },
    { id: 3, name: "ABCI Infrastructures", city: "Pune", state: "Maharashtra", type: "EPC Contractor" },
    { id: 4, name: "3D Works", city: "Pune", state: "Maharashtra", type: "Supplier" },
  ];
  const pick = (patch: Partial<typeof NO_FILTER>) => rows.filter((r) => matchesCompany(r, { ...NO_FILTER, ...patch })).map((r) => r.id);
  assert.deepEqual(pick({ q: "R" }), [1]); // "R" is names starting with R, not every name with an r in it
  assert.deepEqual(pick({ q: "pune" }), [3, 4]);
  assert.deepEqual(pick({ letter: "A" }), [3]);
  assert.deepEqual(pick({ letter: "#" }), [4]);
  assert.deepEqual(pick({ state: "maharashtra", type: "Supplier" }), [4]);
  assert.deepEqual(pick({ state: "Maharashtra", city: "Pune" }), [3, 4]);
  const order = (s: Parameters<typeof compareCompanies>[2]) => [...rows].sort((a, b) => compareCompanies(a, b, s)).map((r) => r.id);
  assert.deepEqual(order("name"), [4, 3, 1, 2]);
  assert.deepEqual(order("name_desc"), [2, 1, 3, 4]);
  assert.deepEqual(order("city"), [1, 4, 3, 2]);
  assert.deepEqual(order("newest"), [4, 3, 2, 1]);
});
