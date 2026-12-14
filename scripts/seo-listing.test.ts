import test from "node:test";
import assert from "node:assert/strict";
import { buildListing, isIndexable, pageText, resolveWhat, typeSlugOf, MIN_INDEXED } from "../src/lib/seo-listing-core";

const types = [
  { city: "Mumbai", state: "Maharashtra", type: "EPC Contractor", n: 30, verified: 2 },
  { city: "Mumbai", state: "Maharashtra", type: "Subcontractor", n: 4, verified: 0 },
  { city: "Nagpur", state: "Maharashtra", type: "General Contractor", n: 1, verified: 0 },
  { city: "Delhi", state: "Delhi", type: "EPC Contractor", n: 10, verified: 1 },
];
const terms = [
  { city: "Mumbai", term: "infrastructure", label: "Infrastructure", n: 12 },
  { city: "Mumbai", term: "flooring", label: "Flooring", n: 3 }, // has its own specialty page: not made here
  { city: "Delhi", term: "infrastructure", label: "Infrastructure", n: 5 },
  { city: "Nagpur", term: "bridges & flyovers", label: "Bridges & Flyovers", n: 1 },
];

test("places, states and trades are counted from the directory", () => {
  const l = buildListing(types, terms);
  assert.deepEqual(l.places.map((p) => [p.city, p.total]), [["Mumbai", 34], ["Delhi", 10], ["Nagpur", 1]]);
  assert.equal(l.places[0].verified, 2);
  assert.equal(l.regions.find((g) => g.slug === "maharashtra")?.total, 35);
  assert.equal(l.regions.find((g) => g.slug === "maharashtra")?.cities.length, 2);
  assert.equal(l.terms.find((t) => t.slug === "infrastructure")?.n, 17);
  assert.ok(!l.terms.some((t) => t.slug === "flooring"), "a specialty trade keeps its own page");
});

test("an address means a type or a trade of that city, nothing else", () => {
  const l = buildListing(types, terms);
  const mumbai = l.places[0];
  assert.equal(resolveWhat(mumbai, "epc-contractors")?.kind, "type");
  assert.equal(resolveWhat(mumbai, "infrastructure")?.kind, "term");
  assert.equal(resolveWhat(mumbai, "bridges-and-flyovers"), null, "Mumbai has no such trade");
  assert.equal(resolveWhat(mumbai, "no-such-thing"), null);
  assert.equal(typeSlugOf("EPC Contractor"), "epc-contractors");
});

test("thin pages are kept out of search results", () => {
  assert.equal(isIndexable(MIN_INDEXED - 1), false);
  assert.equal(isIndexable(MIN_INDEXED), true);
});

test("the text states the real numbers and no invented ones", () => {
  const l = buildListing(types, terms);
  const m = l.places[0];
  const t = pageText({ where: m.city, noun: "Contractors and Construction Companies", total: m.total, verified: m.verified, types: m.types, terms: m.terms }, "city");
  assert.match(t.title, /Contractors in Mumbai: 34 Listed Companies/);
  assert.match(t.intro, /34 contractors and construction companies/);
  assert.match(t.intro, /2 have the Verified badge/);
  assert.match(t.description, /34 contractors/);
  assert.ok(t.title.length <= 70, `title ${t.title.length}`);
  assert.ok(t.description.length <= 160, `description ${t.description.length}`);
  assert.ok(t.faqs.length >= 5);
  const unknown = pageText({ where: "Mumbai", noun: "EPC Contractors", total: 30, verified: null, types: [], terms: [] }, "city-what");
  assert.ok(!/Verified badge yet/.test(unknown.intro + unknown.faqs[0].a), "no claim about verification when it was not counted");
  const one = pageText({ where: "Nagpur", noun: "X", total: 1, verified: 0, types: [], terms: [] }, "city");
  assert.match(one.intro, /1 contractor and construction company/);
});
