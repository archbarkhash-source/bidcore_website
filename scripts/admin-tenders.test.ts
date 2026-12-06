// Unit tests for the website tender admin's pure rules. Run: npm run test:admin
import assert from "node:assert/strict";
import { test } from "node:test";
import { allowedActions, mergeDetail, originOf, parseTenderInput, sameOrigin, slugify } from "../src/lib/admin-tenders-core";

test("a change request must come from this site", () => {
  assert.equal(sameOrigin("https://www.bidcore.in", "www.bidcore.in"), true);
  assert.equal(sameOrigin("https://evil.example", "www.bidcore.in"), false);
  assert.equal(sameOrigin(null, "www.bidcore.in"), false);
  assert.equal(sameOrigin("not a url", "www.bidcore.in"), false);
  assert.equal(sameOrigin("https://www.bidcore.in", null), false);
});

test("a tender needs a title; dates, value and address are checked, nothing is invented", () => {
  assert.equal(parseTenderInput({}).ok, false);
  const bad = parseTenderInput({ title: "Road works, Phase 2", closing_date: "31/12/2026" });
  assert.deepEqual(bad.ok === false && bad.field, "closing_date");
  assert.equal(parseTenderInput({ title: "Road works, Phase 2", closing_date: "2026-02-30" }).ok, false); // not a real day
  assert.equal(parseTenderInput({ title: "Road works, Phase 2", value_inr: "abc" }).ok, false);
  assert.equal(parseTenderInput({ title: "Road works, Phase 2", value_inr: -5 }).ok, false);
  const ok = parseTenderInput({ title: " Road works, Phase 2 ", value_inr: "1,25,00,000", closing_date: "2026-12-31", official_url: "nhai.gov.in/notice", required_documents: "PAN\n\n GST certificate \n" });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value.title, "Road works, Phase 2");
    assert.equal(ok.value.value_inr, 12500000);
    assert.equal(ok.value.official_url, "https://nhai.gov.in/notice");
    assert.deepEqual(ok.value.required_documents, ["PAN", "GST certificate"]);
    assert.equal(ok.value.organization, null); // left empty stays empty
  }
});

test("an official link is https only", () => {
  const r = parseTenderInput({ title: "Road works, Phase 2", official_url: "http://site.test/a" });
  assert.equal(r.ok && r.value.official_url, "https://site.test/a");
  assert.equal(parseTenderInput({ title: "Road works, Phase 2", official_url: "javascript:alert(1)" }).ok, false);
});

test("slugs are plain ASCII", () => {
  assert.equal(slugify("Construction of 4-Lane Road (NH-10), Sikkim!"), "construction-of-4-lane-road-nh-10-sikkim");
  assert.equal(slugify("   "), "");
});

test("every tender can be edited, hidden and shown; only the admin's own can be deleted", () => {
  assert.equal(originOf("admin:3f2a"), "admin");
  assert.equal(originOf("local:41"), "software");
  assert.deepEqual(allowedActions("software"), ["update", "withdraw", "restore"]);
  assert.deepEqual(allowedActions("admin"), ["update", "withdraw", "restore", "delete"]);
});

test("editing keeps the stored detail keys the form does not show and removes a field that was emptied", () => {
  const stored = { official_url: "https://old.example/n", eligibility: "Class A", required_documents: ["PAN"], documents: [{ id: 7, name: "NIT.pdf" }], bid_form: { lines: 3 } };
  const merged = mergeDetail(stored, { official_url: "https://new.example/n", eligibility: null, clarification_deadline: "2026-12-20", site_visit_date: null, required_documents: [] });
  assert.equal(merged.official_url, "https://new.example/n");
  assert.equal("eligibility" in merged, false);
  assert.equal("required_documents" in merged, false);
  assert.equal(merged.clarification_deadline, "2026-12-20");
  assert.deepEqual(merged.documents, [{ id: 7, name: "NIT.pdf" }]);
  assert.deepEqual(merged.bid_form, { lines: 3 });
  assert.deepEqual(stored.required_documents, ["PAN"]); // the stored object itself is not changed
  assert.deepEqual(mergeDetail(null, { official_url: null, eligibility: null, clarification_deadline: null, site_visit_date: null, required_documents: [] }), {});
});
