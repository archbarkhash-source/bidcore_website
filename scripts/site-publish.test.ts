import assert from "node:assert/strict";
import test from "node:test";
import { keyPrefixOf, localIdOk, parsePublication, slugOf, sourceKeyOf } from "../src/lib/site-publish-core";

const good = { title: "  Hospital Works ", organization: "PWD", state: "Maharashtra", city: "Pune", value_inr: 1.5e7, closing_date: "2026-12-31", status: "open", submission_mode: "bidcore", summary: "S" };

test("a tender is cut down to the public whitelist", () => {
  const r = parsePublication({
    ...good, estimate: "SECRET", notes: "private", contact_email: "x@y.z", etender_url: "javascript:alert(1)", official_url: "https://eprocure.gov.in/x", required_documents: ["GST", "", 5],
    documents: [{ name: "NIT.pdf", type: "pdf", download_url: "http://127.0.0.1:8000/x", id: 4 }, { name: "" }], bid_form: { fields: [] }, eligibility: "Class A",
  });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.row.title, "Hospital Works");
  assert.deepEqual(r.row.detail, { eligibility: "Class A", official_url: "https://eprocure.gov.in/x", required_documents: ["GST"], documents: [{ name: "NIT.pdf", type: "pdf" }], bid_form: { fields: [] } });
  assert.equal(r.row.closed, false);
  assert.equal(r.row.closing_date, "2026-12-31");
  assert.ok(!JSON.stringify(r.row).includes("SECRET") && !JSON.stringify(r.row).includes("127.0.0.1") && !JSON.stringify(r.row).includes("x@y.z"));
});

test("what is not a tender, a number, a date or a size is refused or dropped", () => {
  assert.equal(parsePublication(null).ok, false);
  assert.equal(parsePublication({ ...good, title: "  " }).ok, false);
  assert.equal(parsePublication({ ...good, value_inr: -1 }).ok, false);
  assert.equal(parsePublication({ ...good, value_inr: "9" }).ok, false);
  assert.equal(parsePublication({ ...good, bid_form: { big: "x".repeat(70_000) } }).ok, false);
  const r = parsePublication({ ...good, closing_date: "2026-02-31", published_at: "nonsense", status: "closed", submission_mode: "weird", amendment_count: 99999 });
  assert.ok(r.ok);
  if (r.ok) assert.deepEqual([r.row.closing_date, r.row.published_at, r.row.closed, r.row.submission_mode, r.row.amendment_count], [null, null, true, "bidcore", 1000]);
});

test("a row key names the account, so one account can never address another's tender", () => {
  const a = sourceKeyOf("acc-1", "pc-1", "7");
  const b = sourceKeyOf("acc-2", "pc-1", "7");
  assert.notEqual(a, b);
  assert.ok(a.startsWith(keyPrefixOf("acc-1")) && !b.startsWith(keyPrefixOf("acc-1")));
  assert.ok(localIdOk("7") && localIdOk("abc_-9"));
  for (const bad of ["", "a:b", "../x", "a b", "x".repeat(65), 7 as unknown as string]) assert.equal(localIdOk(bad), false, String(bad));
});

test("the address is stable for one tender and differs between tenders", () => {
  const k = sourceKeyOf("acc-1", "pc-1", "7");
  assert.equal(slugOf("Hospital Works", k), slugOf("Hospital Works", k));
  assert.notEqual(slugOf("Hospital Works", k), slugOf("Hospital Works", sourceKeyOf("acc-1", "pc-1", "8")));
  assert.match(slugOf("Hospital Works", k), /^hospital-works-[0-9a-f]{8}$/);
  assert.match(slugOf("!!!", k), /^tender-[0-9a-f]{8}$/);
});
