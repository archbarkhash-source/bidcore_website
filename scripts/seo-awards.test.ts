// The specialty-trade pages and the awarded government tenders: their rules. Run with the other tests.
import assert from "node:assert/strict";
import { test } from "node:test";
import { SPECIALTY_PAGES, GROUP_ORDER, citySlugOf, contractorsOf, specialtyFaqs, specialtyOf, specialtyPath, specialtyText } from "../src/lib/specialty-trades";
import { againstEstimate, awardSlug, overLowest, parseAward, parseBids, rupees } from "../src/lib/awards-core";

test("every specialty has its own address, and the addresses are unique", () => {
  const slugs = SPECIALTY_PAGES.map((p) => p.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const s of slugs) assert.match(s, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.equal(specialtyOf("flooring")?.trade, "Flooring");
  assert.equal(specialtyOf("waterproofing")?.trade, "Waterproofing");
  assert.equal(specialtyOf("structural-and-steel")?.trade, "Structural & steel");
  assert.equal(specialtyOf("nope"), undefined);
  assert.equal(specialtyPath(specialtyOf("flooring")!, "mumbai"), "/specialty-contractors/flooring/mumbai");
  assert.equal(citySlugOf("New Delhi"), "new-delhi");
});

test("the title says what people search, within a sensible length", () => {
  const f = specialtyOf("flooring")!;
  assert.match(specialtyText(specialtyOf("mep")!).description, /Find MEP contractors/);
  assert.equal(specialtyText(f).title, "Flooring Contractors & Vendors in India | Bidcore");
  assert.equal(specialtyText(f, "Mumbai").title, "Flooring Contractors in Mumbai | Flooring Vendors | Bidcore");
  for (const p of SPECIALTY_PAGES) {
    assert.ok(specialtyText(p).title.length <= 75, p.slug);
    assert.ok(specialtyText(p).description.length <= 220, p.slug);
    assert.equal(specialtyFaqs(p).length, 4);
  }
  assert.ok(specialtyOf("waterproofing")!.terms.includes("Waterproofing materials")); // a supplier of the material is also found
});

test("an award needs the work, the department and the winner; amounts and dates are checked", () => {
  const ok = { title: " Flyover at Nagpur ", authority: "PWD", awarded_to: "ABC Infra", estimated_value: "₹ 2,50,00,000", award_value: "23850000", award_date: "2026-11-30", source_url: "https://eprocure.gov.in/x" };
  const r = parseAward(ok, new Date("2026-12-12"));
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.value.title, "Flyover at Nagpur");
    assert.equal(r.value.estimated_value, 25_000_000);
    assert.equal(r.value.award_value, 23_850_000);
  }
  for (const [k, v] of [["title", ""], ["authority", " "], ["awarded_to", undefined], ["award_value", "abc"], ["bidders", "0"], ["award_date", "30-11-2026"], ["award_date", "2027-01-31"], ["source_url", "javascript:alert(1)"], ["company_slug", "Bad Slug!"]] as const)
    assert.equal(parseAward({ ...ok, [k]: v }, new Date("2026-12-12")).ok, false, `${k}=${v}`);
  assert.equal(parseAward({ ...ok, award_date: "2026-02-30" }, new Date("2026-12-12")).ok, false); // a day that does not exist
  assert.equal(rupees(""), null);
  assert.equal(rupees("Rs. 1,000"), 1000);
  assert.equal(rupees("-5"), "bad");
});

test("an award's address reads like the work and the place; the estimate comparison is plain", () => {
  assert.equal(awardSlug({ title: "Construction of 4-lane Flyover (Package II)", city: "Nagpur", state: "Maharashtra" }), "construction-of-4-lane-flyover-package-ii-nagpur");
  assert.equal(awardSlug({ title: "!!!", city: null, state: null }), "award");
  assert.equal(awardSlug({ title: "Road", city: null, state: "Goa" }, "ab12"), "road-goa-ab12");
  assert.equal(againstEstimate(25_000_000, 23_750_000), "5.0% below the estimate");
  assert.equal(againstEstimate(100, 110), "10.0% above the estimate");
  assert.equal(againstEstimate(100, 100), "At the estimate");
  assert.equal(againstEstimate(null, 5), null);
});

test("Flooring, Painting and Home décor are categories, and every trade sits under a heading", () => {
  assert.equal(specialtyOf("home-decor")?.trade, "Home décor");
  assert.equal(contractorsOf(specialtyOf("home-decor")!), "Home Décor Contractors");
  assert.equal(contractorsOf(specialtyOf("fire-fighting")!), "Fire Fighting Contractors");
  assert.equal(contractorsOf(specialtyOf("structural-and-steel")!), "Structural & Steel Contractors");
  assert.equal(contractorsOf(specialtyOf("mep")!), "MEP Contractors");
  assert.equal(specialtyOf("flooring")!.group, "Flooring & tiling");
  assert.equal(specialtyOf("painting")!.group, "Painting & home décor");
  assert.ok(specialtyOf("painting")!.terms.includes("Painting contractor"));
  assert.ok(specialtyOf("home-decor")!.terms.includes("Home decor")); // written without the accent
  for (const p of SPECIALTY_PAGES) assert.ok(GROUP_ORDER.includes(p.group), p.slug);
  assert.ok(SPECIALTY_PAGES.length >= 50);
});

test("bids are read one per line, lowest first, and the winner comes from the lowest bid when not typed", () => {
  assert.deepEqual(parseBids("XYZ Builders, 24,510,000\nABC Infra Pvt Ltd, 23850000\nPQR Constructions"), [
    { company: "ABC Infra Pvt Ltd", amount: 23_850_000 },
    { company: "XYZ Builders", amount: 24_510_000 },
    { company: "PQR Constructions", amount: null },
  ]);
  assert.deepEqual(parseBids("Smith, Jones and Co"), [{ company: "Smith, Jones and Co", amount: null }]); // a comma inside a name
  assert.deepEqual(parseBids(""), []);
  const base = { title: "Footpath at Chhatarpur", authority: "UAD" };
  const r = parseAward({ ...base, bids: "B Co, 200\nA Co, 100", tender_type: "private" });
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.value.awarded_to, "A Co");
    assert.equal(r.value.award_value, 100);
    assert.equal(r.value.tender_type, "private");
    assert.equal(r.value.outcome, "awarded");
  }
  // the form sends the bidders as rows: ranked lowest first (L1, L2, L3), and an awardee who is not L1 gets their own bid as the contract value
  const rows = [
    { company: "C Co", amount: "3,00,000" },
    { company: "A Co", amount: "1,00,000" },
    { company: "B Co", amount: "200000" },
  ];
  const l1 = parseAward({ ...base, bids: rows });
  assert.ok(l1.ok);
  if (l1.ok) {
    assert.deepEqual(l1.value.bids.map((b) => b.company), ["A Co", "B Co", "C Co"]);
    assert.equal(l1.value.awarded_to, "A Co");
    assert.equal(l1.value.award_value, 100_000);
  }
  const l2 = parseAward({ ...base, bids: rows, awarded_to: "B Co" });
  assert.ok(l2.ok && l2.value.awarded_to === "B Co" && l2.value.award_value === 200_000);
  assert.equal(parseAward({ ...base, bids: [{ company: "", amount: "5" }] }).ok, false); // a bidder needs a company name
  assert.equal(parseAward({ ...base }).ok, false); // no winner and no bids
  const c = parseAward({ ...base, outcome: "cancelled" });
  assert.ok(c.ok && c.value.awarded_to === null && c.value.award_value === null); // a cancelled tender has no winner
  assert.equal(parseAward({ ...base, bids: "A Co, lots" }).ok, true); // "lots" is not an amount: the whole line is a company name
  assert.equal(parseAward({ ...base, bids: "A Co, 10", tender_type: "weird" }).ok && true, true); // an unknown type falls back to government
  assert.equal(overLowest(200, 100), "+100.0% over lowest");
  assert.equal(overLowest(100, 100), "Lowest");
  assert.equal(overLowest(null, 100), "");
});
