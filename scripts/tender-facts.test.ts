// The grouped facts of a tender page (also used by the admin form's preview). Run with the other tests: npm run test:admin
import assert from "node:assert/strict";
import { test } from "node:test";
import { tenderFacts } from "../src/lib/tender-facts";
import type { Tender } from "../src/lib/bidcore-api";

const base: Tender = { id: 1, slug: "t", title: "Road", reference_no: "REF/1", organization: "NHAI", category: "Roads & Highways", state: "Tamil Nadu", city: "Chennai", location: "Chennai, Tamil Nadu", value_inr: 12500000, summary: null, published_at: "2026-12-06T12:00:00Z", closing_date: "2026-12-31", status: "open", submission_mode: "external", amended_at: null, amendment_count: 0 };

test("facts are grouped, empty ones are left out, rupees are written in lakh grouping and the pre-bid meeting is named so", () => {
  const groups = tenderFacts({ ...base, site_visit_date: "2026-12-10", closing_time: "15:00", etender_url: "https://tntenders.gov.in", more: { tender_id: "2026_X_1", emd_amount: 250000, tender_fee: 11800, site_visit_time: "11:30", bid_validity_days: 90 } });
  const by = Object.fromEntries(groups.map((g) => [g.title, Object.fromEntries(g.facts.map((f) => [f.label, f.value]))]));
  assert.equal(by["Tender details"]["Tender ID"], "2026_X_1");
  assert.equal(by["Tender details"]["Bid validity"], "90 days");
  assert.equal(by["Tender fee, EMD and bid security"]["EMD"], "₹2,50,000");
  assert.equal(by["Tender fee, EMD and bid security"]["Tender fee"], "₹11,800");
  assert.equal(by["Critical dates"]["Pre-bid meeting"], "10 Dec 2026, 11:30 AM IST");
  assert.equal(by["Critical dates"]["Bid submission deadline"], "31 Dec 2026, 3:00 PM IST");
  assert.equal(by["Critical dates"]["Site visit"], undefined);
  assert.equal(by["Location"]["Location"], "Chennai, Tamil Nadu");
  assert.equal(groups.some((g) => g.title === "Organisation" && g.facts.length === 0), false);
});

test("the Open in Tender Connect address names the target and carries only the slug and company name", async () => {
  const { tenderConnectUrl } = await import("../src/lib/tender-connect-link");
  assert.equal(tenderConnectUrl({ kind: "tender", slug: "road-works-pune" }), "tenderconnect://tender?slug=road-works-pune");
  assert.equal(tenderConnectUrl({ kind: "company", slug: "abc-delhi", name: "ABC Infra & Co" }), "tenderconnect://company?slug=abc-delhi&name=ABC+Infra+%26+Co");
});

test("General Contractor and EPC Contractor are found together, the chosen one first", async () => {
  const { typesFound, searchPartner } = await import("../src/lib/directory-core");
  assert.deepEqual(typesFound(["General Contractor"]), ["general contractor", "epc contractor"]);
  assert.deepEqual(typesFound(["EPC Contractor"]), ["epc contractor", "general contractor"]);
  assert.deepEqual(typesFound(["EPC Contractor", "General Contractor"]), ["epc contractor", "general contractor"]);
  assert.deepEqual(typesFound(["Supplier"]), ["supplier"]);
  assert.equal(searchPartner("General"), "epc");
  assert.equal(searchPartner("epc"), "general");
  assert.equal(searchPartner("civil"), null);
});

test("the nearest known city to a position, for Use my current location", async () => {
  const { nearestCity } = await import("../src/lib/pincode-core");
  assert.deepEqual(nearestCity(19.12, 72.85), { city: "Mumbai", km: 6 });
  assert.equal(nearestCity(18.99, 73.2)?.city, "Panvel");
  assert.equal(nearestCity(12.95, 77.6)?.city, "Bengaluru"); // Bangalore and Bengaluru are one city
  assert.equal(nearestCity(0, 0), null); // nowhere near a listed city
  assert.equal(nearestCity(Number.NaN, 77), null);
});
