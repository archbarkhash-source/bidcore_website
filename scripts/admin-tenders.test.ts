// Unit tests for the website tender admin's pure rules. Run: npm run test:admin
import assert from "node:assert/strict";
import { test } from "node:test";
import { adminEmails, allowedActions, isAdminEmail, originOf, parseTenderInput, sameOrigin, slugify } from "../src/lib/admin-tenders-core";

test("only the e-mails in ADMIN_EMAILS are admins; unset means nobody", () => {
  assert.deepEqual(adminEmails(" Owner@Example.com, second@x.in;third@y.org  not-an-email"), ["owner@example.com", "second@x.in", "third@y.org"]);
  assert.equal(isAdminEmail("OWNER@example.com", "owner@example.com"), true);
  assert.equal(isAdminEmail("someone@example.com", "owner@example.com"), false);
  assert.equal(isAdminEmail("owner@example.com", undefined), false);
  assert.equal(isAdminEmail("owner@example.com", ""), false);
  assert.equal(isAdminEmail(null, "owner@example.com"), false);
});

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

test("a tender published from the software can only be hidden or shown; the admin's own can be edited and deleted", () => {
  assert.equal(originOf("admin:3f2a"), "admin");
  assert.equal(originOf("local:41"), "software");
  assert.deepEqual(allowedActions("software"), ["withdraw", "restore"]);
  assert.deepEqual(allowedActions("admin"), ["update", "withdraw", "restore", "delete"]);
});
