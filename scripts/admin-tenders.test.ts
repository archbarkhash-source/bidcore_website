// Unit tests for the website tender admin's pure rules. Run: npm run test:admin
import assert from "node:assert/strict";
import { test } from "node:test";
import { allowedActions, mergeDetail, originOf, publishedAtOf, parseTenderInput, sameOrigin, slugify } from "../src/lib/admin-tenders-core";

const NO_CONTACT = { contact_name: null, contact_designation: null, contact_email: null, contact_phone: null };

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

test("an estimated value typed with the rupee sign and lakh / crore commas is read as the number", () => {
  const ok = parseTenderInput({ title: "Road works, Phase 2", value_inr: "₹ 2,88,11,90,10,000" });
  assert.equal(ok.ok && ok.value.value_inr, 288119010000);
  assert.equal(parseTenderInput({ title: "Road works, Phase 2", value_inr: "Rs. 12,50,000" }).ok && true, true);
});

test("a long government title (several projects in one notice) is kept whole, not cut at 300 characters", () => {
  const title = "Request for Proposal (RFP) from qualified bidders for Construction of Access Controlled Expressway i) Nagpur-Gondia Expressway including Tiroda Connector & Gondia Bypass (ii) Bhandara – Gadchiroli Expressway including Sawarkheda-Koknagad Expressway Link (iii) Nagpur-Chandrapur Expressway including Chandrapur Connector (iv) Navegaon More - Konsari – Surjagad Mining Corridor (v) Pune Ring Road (East) from Valti to Shivare in the state of Maharashtra on EPC Mode";
  assert.equal(title.length > 300, true);
  const ok = parseTenderInput({ title });
  assert.equal(ok.ok && ok.value.title, title);
});

test("RFI, site visit, online and offline submission dates and the bid security are read and checked", () => {
  const ok = parseTenderInput({ title: "Road works, Phase 2", clarification_deadline: "2026-11-20", site_visit_date: "2026-11-16", online_bid_date: "2026-12-23", offline_bid_date: "2026-12-24", bid_security: "  Original Bank Guarantee against Bid Security  " });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value.clarification_deadline, "2026-11-20");
    assert.equal(ok.value.site_visit_date, "2026-11-16");
    assert.equal(ok.value.online_bid_date, "2026-12-23");
    assert.equal(ok.value.offline_bid_date, "2026-12-24");
    assert.equal(ok.value.bid_security, "Original Bank Guarantee against Bid Security");
  }
  const none = parseTenderInput({ title: "Road works, Phase 2" });
  assert.equal(none.ok && none.value.bid_security, null); // nothing is invented
  for (const field of ["clarification_deadline", "site_visit_date", "online_bid_date", "offline_bid_date"]) {
    const bad = parseTenderInput({ title: "Road works, Phase 2", [field]: "24/12/2026" });
    assert.equal(bad.ok === false && bad.field, field);
  }
});

test("the bid submission time and the e-tender web link are read and checked", () => {
  const ok = parseTenderInput({ title: "Road works, Phase 2", opening_time: "15:30", closing_time: "15:00", etender_url: "mahatenders.gov.in" });
  assert.equal(ok.ok && ok.value.opening_time, "15:30");
  assert.equal(ok.ok && ok.value.closing_time, "15:00");
  assert.equal(ok.ok && ok.value.etender_url, "https://mahatenders.gov.in");
  const none = parseTenderInput({ title: "Road works, Phase 2" });
  assert.equal(none.ok && none.value.closing_time, null);
  assert.equal(none.ok && none.value.etender_url, null);
  for (const t of ["3 pm", "24:00", "15:60", "9:00"]) {
    assert.equal(parseTenderInput({ title: "Road works, Phase 2", closing_time: t }).ok, false, t);
    assert.equal(parseTenderInput({ title: "Road works, Phase 2", opening_time: t }).ok, false, t);
  }
  assert.equal(parseTenderInput({ title: "Road works, Phase 2", etender_url: "javascript:alert(1)" }).ok, false);
});

test("the government's publication date and the bidcore.in publication date are two separate dates", () => {
  const ok = parseTenderInput({ title: "Road works, Phase 2", issuer_published_date: "2026-10-30", published_date: "2026-12-06" });
  assert.equal(ok.ok && ok.value.issuer_published_date, "2026-10-30");
  assert.equal(ok.ok && ok.value.published_date, "2026-12-06");
  assert.equal(mergeDetail({ site_visit_date: "2026-11-16" }, { official_url: null, eligibility: null, issuer_published_date: "2026-10-30", clarification_deadline: null, site_visit_date: "2026-11-16", online_bid_date: null, offline_bid_date: null, opening_time: null, closing_time: null, etender_url: null, bid_security: null, required_documents: [], ...NO_CONTACT }).issuer_published_date, "2026-10-30");
  const bad = parseTenderInput({ title: "Road works, Phase 2", issuer_published_date: "30/10/2026" });
  assert.equal(bad.ok === false && bad.field, "issuer_published_date");
  const none = parseTenderInput({ title: "Road works, Phase 2" });
  assert.equal(none.ok && none.value.issuer_published_date, null);
});

test("the proposal's published date is the date on the notice; empty means the day it is added", () => {
  const ok = parseTenderInput({ title: "Road works, Phase 2", published_date: "2026-10-30" });
  assert.equal(ok.ok && ok.value.published_date, "2026-10-30");
  assert.equal(publishedAtOf("2026-10-30"), "2026-10-30T12:00:00Z"); // noon UTC: the same calendar day in India and in the US
  assert.equal(publishedAtOf(null), null);
  const none = parseTenderInput({ title: "Road works, Phase 2" });
  assert.equal(none.ok && none.value.published_date, null);
  const bad = parseTenderInput({ title: "Road works, Phase 2", published_date: "30/10/2026" });
  assert.equal(bad.ok === false && bad.field, "published_date");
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

test("every tender can be edited, hidden, shown and completely deleted, whether typed here or published from the software", () => {
  assert.equal(originOf("admin:3f2a"), "admin");
  assert.equal(originOf("local:41"), "software");
  assert.deepEqual(allowedActions("software"), ["update", "withdraw", "restore", "delete"]);
  assert.deepEqual(allowedActions("admin"), ["update", "withdraw", "restore", "delete"]);
});

test("editing keeps the stored detail keys the form does not show and removes a field that was emptied", () => {
  const stored = { official_url: "https://old.example/n", eligibility: "Class A", required_documents: ["PAN"], documents: [{ id: 7, name: "NIT.pdf" }], bid_form: { lines: 3 } };
  const merged = mergeDetail(stored, { official_url: "https://new.example/n", eligibility: null, issuer_published_date: null, clarification_deadline: "2026-12-20", site_visit_date: null, online_bid_date: "2026-12-23", offline_bid_date: "2026-12-24", opening_time: "15:30", closing_time: "15:00", etender_url: "https://mahatenders.gov.in", bid_security: "Original Bank Guarantee", required_documents: [], ...NO_CONTACT });
  assert.equal(merged.online_bid_date, "2026-12-23");
  assert.equal(merged.offline_bid_date, "2026-12-24");
  assert.equal(merged.bid_security, "Original Bank Guarantee");
  assert.equal(merged.closing_time, "15:00");
  assert.equal(merged.opening_time, "15:30");
  assert.equal(merged.etender_url, "https://mahatenders.gov.in");
  assert.equal(merged.official_url, "https://new.example/n");
  assert.equal("eligibility" in merged, false);
  assert.equal("required_documents" in merged, false);
  assert.equal(merged.clarification_deadline, "2026-12-20");
  assert.deepEqual(merged.documents, [{ id: 7, name: "NIT.pdf" }]);
  assert.deepEqual(merged.bid_form, { lines: 3 });
  assert.deepEqual(stored.required_documents, ["PAN"]); // the stored object itself is not changed
  assert.deepEqual(mergeDetail(null, { official_url: null, eligibility: null, issuer_published_date: null, clarification_deadline: null, site_visit_date: null, online_bid_date: null, offline_bid_date: null, opening_time: null, closing_time: null, etender_url: null, bid_security: null, required_documents: [], ...NO_CONTACT }), {});
});

test("tender type: government, private or empty, kept in the stored detail", () => {
  const gov = parseTenderInput({ title: "Road works, Phase 2", tender_type: "government" });
  assert.equal(gov.ok && gov.value.tender_type, "government");
  const none = parseTenderInput({ title: "Road works, Phase 2", tender_type: "" });
  assert.equal(none.ok && none.value.tender_type, null);
  assert.equal(parseTenderInput({ title: "Road works, Phase 2", tender_type: "ngo" }).ok, false);
  assert.ok(gov.ok && none.ok);
  if (gov.ok && none.ok) {
    assert.equal(mergeDetail({}, gov.value).tender_type, "government");
    assert.equal("tender_type" in mergeDetail({ tender_type: "private" }, none.value), false);
  }
});

test("Government/PSUs can be chosen as the tender type", () => {
  const psu = parseTenderInput({ title: "Road works, Phase 2", tender_type: "psu" });
  assert.equal(psu.ok && psu.value.tender_type, "psu");
});

test("the Tamil Nadu / NHAI style fields are read: rupee amounts, dates with times, counts and choices; a wrong one names its field", () => {
  const ok = parseTenderInput({
    title: "Construction of road, Phase 2",
    tender_id: "2026_WRD_123456_1",
    procurement_type: "Open Tender",
    contract_type: "Item rate",
    emd_amount: "₹ 2,50,000",
    tender_fee: "Rs. 11,800",
    bid_validity_days: "90",
    number_of_covers: 2,
    doc_download_start: "2026-12-01",
    doc_download_start_time: "10:00",
    pincode: "600001",
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.deepEqual(ok.value.extra, { tender_id: "2026_WRD_123456_1", procurement_type: "Open Tender", contract_type: "Item rate", pincode: "600001", doc_download_start: "2026-12-01", doc_download_start_time: "10:00", tender_fee: 11800, emd_amount: 250000, bid_validity_days: 90, number_of_covers: 2 });
  }
  const field = (b: Record<string, unknown>) => { const r = parseTenderInput({ title: "Construction of road", ...b }); return r.ok ? null : r.field; };
  assert.equal(field({ emd_amount: "abc" }), "emd_amount");
  assert.equal(field({ doc_download_end: "2026-02-30" }), "doc_download_end");
  assert.equal(field({ site_visit_time: "25:00" }), "site_visit_time");
  assert.equal(field({ pincode: "60001" }), "pincode");
  assert.equal(field({ number_of_covers: "0" }), "number_of_covers");
  assert.equal(field({ emd_exemption: "maybe" }), "emd_exemption");
});

test("saving the form keeps unknown detail keys, replaces the form's extra fields and removes the ones left empty", () => {
  const base = { ...NO_CONTACT, official_url: null, eligibility: null, issuer_published_date: null, clarification_deadline: null, site_visit_date: null, online_bid_date: null, offline_bid_date: null, opening_time: null, closing_time: null, etender_url: null, bid_security: null, required_documents: [], tender_type: null };
  const merged = mergeDetail({ documents: [{ name: "a.pdf" }], department: "Old", emd_amount: 5 }, { ...base, extra: { tender_id: "T1", emd_amount: 250000 } });
  assert.deepEqual(merged, { documents: [{ name: "a.pdf" }], tender_id: "T1", emd_amount: 250000 });
  assert.equal(mergeDetail({ department: "Keep" }, base).department, "Keep"); // no extra given: left alone
});
