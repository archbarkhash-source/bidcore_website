import test from "node:test";
import assert from "node:assert/strict";
import { FACETS, FACET_SLUGS, RESERVED_SEGMENTS, facetForPhrase, facetInQuery, facetOf, facetOfType, facetsOfTerms, normTerm, termIn } from "../src/lib/seo-facets";
import { STATE_DEFS, citySegment, geoOf, knownCitiesOf } from "../src/lib/seo-geo";
import { allPages, buildIndex, countOf, duplicateMeta, resolve, sitemapPaths, textOf, treatmentOf, type FacetRow, type TypeRow } from "../src/lib/seo-directory-core";

const typeFacet = (t: string) => facetOfType(t)?.slug ?? null;

test("a state, a trade, a company type and a fixed word never share an address", () => {
  const states = new Set(STATE_DEFS.map((s) => s.slug));
  assert.equal(states.size, 36); // 28 states and 8 union territories
  for (const slug of FACET_SLUGS) {
    assert.ok(!states.has(slug), `${slug} is also a state`);
    assert.ok(!RESERVED_SEGMENTS.has(slug), `${slug} is a fixed word`);
  }
  assert.equal(FACET_SLUGS.size, FACETS.length, "two facets have the same slug");
  // every city the directory knows has an address segment that is not a trade, a state or a fixed word
  for (const st of STATE_DEFS) for (const c of knownCitiesOf(st.slug)) {
    const seg = citySegment(c);
    assert.ok(!FACET_SLUGS.has(seg) && !states.has(seg) && !RESERVED_SEGMENTS.has(seg), `${c} -> ${seg}`);
  }
  // a city named like a trade or a state is told apart
  assert.equal(citySegment("Goa"), "goa-city");
  assert.equal(citySegment("Trade"), "trade-city");
  assert.equal(citySegment("Chennai"), "chennai");
});

test("free-text places become one state and one city", () => {
  const g = (c: string | null, s: string | null) => { const x = geoOf(c, s); return `${x.stateSlug}/${x.citySlug}`; };
  assert.equal(g("Chennai, Tamil Nadu", "Tamil Nadu"), "tamil-nadu/chennai");
  assert.equal(g("Madras", "Tamil Nadu"), "tamil-nadu/chennai");
  assert.equal(g("Bangalore", "Karnataka"), "karnataka/bengaluru");
  assert.equal(g("Bengaluru", null), "karnataka/bengaluru"); // the city's own state when none is given
  assert.equal(g("Pimpri-Chinchwad, Pune", "Maharashtra"), "maharashtra/pimpri-chinchwad");
  assert.equal(g("Mumbai", "Maharashtra"), "maharashtra/mumbai");
  assert.equal(g("delhi", "Delhi NCR"), "delhi/null"); // Delhi is its state's own page
  assert.equal(geoOf("delhi", "Delhi NCR").merged, true);
  assert.equal(g("New Delhi", "Delhi"), "delhi/null");
  assert.equal(g("Noida", "Delhi NCR"), "uttar-pradesh/noida");
  assert.equal(g("Gurgaon", "Delhi NCR"), "haryana/gurugram");
  assert.equal(g("Sahibabad", "Uttar Pradesh"), "uttar-pradesh/ghaziabad");
  assert.equal(g("Pune", "Orissa"), "odisha/pune"); // the stated state wins; the city keeps its name
  assert.equal(g("Xyzville", "Kerala"), "kerala/xyzville");
  assert.equal(g("12345", "Kerala"), "kerala/null"); // not a place name: only the state
  assert.equal(g("Chennai", null), "tamil-nadu/chennai");
  assert.equal(g("Atlantis", null), "null/null"); // nothing to place it by
  assert.equal(g("", ""), "null/null");
});

test("trades are matched by the words a company wrote, however it spelled them", () => {
  assert.equal(normTerm("Pre-engineered buildings (PEB)"), "pre engineered buildings peb");
  assert.equal(normTerm("RCC & Concrete Works"), "rcc and concrete works");
  assert.equal(normTerm("Façade & glazing"), "facade and glazing");
  const slugs = (...t: string[]) => facetsOfTerms(t).map((f) => f.slug);
  assert.ok(slugs("pre-engineered buildings (peb)").includes("peb-contractors"));
  assert.ok(slugs("rcc & concrete works").includes("rcc-contractors"));
  assert.ok(slugs("Interior & finishing works").includes("interior-finishing-contractors"));
  assert.ok(slugs("Corporate fit-outs").includes("interior-fit-out-contractors"));
  assert.ok(slugs("roads & highways").includes("highway-contractors"));
  assert.ok(slugs("roads & highways").includes("road-contractors"));
  assert.ok(slugs("Civil").includes("civil-contractors"));
  assert.ok(slugs("Painting & coating").includes("painting-contractors"));
  // genuinely different trades stay apart
  assert.ok(!slugs("Interior fit-out").includes("interior-finishing-contractors"));
  assert.ok(!slugs("Fire fighting").includes("plumbing-contractors"));
  assert.ok(!slugs("Roofing").includes("waterproofing-contractors"));
  assert.deepEqual(slugs("something nobody lists"), []);
  const civil = facetOf("civil-contractors");
  assert.ok(civil && termIn(civil, "civil works") && !termIn(civil, "uncivil"));
});

test("what people type finds the trade", () => {
  const f = (q: string) => facetForPhrase(q)?.slug ?? null;
  assert.equal(f("Fitout"), "interior-fit-out-contractors");
  assert.equal(f("fit-out"), "interior-fit-out-contractors");
  assert.equal(f("Interior Fit Out"), "interior-fit-out-contractors");
  assert.equal(f("interior finishing"), "interior-finishing-contractors");
  assert.equal(f("finishing contractor"), "interior-finishing-contractors");
  assert.equal(f("RCC contractor"), "rcc-contractors");
  assert.equal(f("concrete contractor"), "rcc-contractors");
  assert.equal(f("MEP services"), "mep-contractors");
  assert.equal(f("MEP contractor"), "mep-contractors");
  assert.equal(f("Pre-engineered building"), "peb-contractors");
  assert.equal(f("PEB contractor"), "peb-contractors");
  assert.equal(f("civil construction company"), "civil-contractors");
  assert.equal(f("Civil contractor"), "civil-contractors");
  assert.equal(f("interior"), null); // a word alone is not guessed
  assert.equal(f("nonsense phrase"), null);
  const q = facetInQuery("fitout contractors in chennai");
  assert.equal(q?.facet.slug, "interior-fit-out-contractors");
  assert.equal(q?.rest, "contractors in chennai");
  // different trades are never merged by a synonym
  assert.notEqual(f("fit out"), f("interior finishing"));
});

// ---- a small directory: Chennai 4 civil + 2 electrical, Madurai 1 civil, Mumbai 3 EPC (2 civil) ------------------------------------------------------------------
const types: TypeRow[] = [
  { state: "tamil nadu", city: "chennai", type: "General Contractor", n: 4, v: 1 },
  { state: "tamil nadu", city: "chennai", type: "Subcontractor", n: 2, v: 0 },
  { state: "tamil nadu", city: "madurai", type: "General Contractor", n: 1, v: 0 },
  { state: "maharashtra", city: "mumbai", type: "EPC Contractor", n: 3, v: 2 },
  { state: "delhi", city: "delhi", type: "EPC Contractor", n: 3, v: 0 },
];
const facets: FacetRow[] = [
  { state: "tamil nadu", city: "chennai", facet: "civil-contractors", n: 4, v: 1 },
  { state: "tamil nadu", city: "chennai", facet: "electrical-contractors", n: 2, v: 0 },
  { state: "tamil nadu", city: "madurai", facet: "civil-contractors", n: 1, v: 0 },
  { state: "maharashtra", city: "mumbai", facet: "civil-contractors", n: 2, v: 1 },
  { state: "delhi", city: "delhi", facet: "electrical-contractors", n: 1, v: 0 },
];
const idx = buildIndex(types, facets, typeFacet);

test("counts roll up from the city to the state to the country", () => {
  assert.equal(idx.national.total, 13);
  assert.equal(idx.national.byFacet.get("civil-contractors"), 7);
  const tn = idx.states.get("tamil-nadu");
  assert.equal(tn?.counts.total, 7);
  assert.equal(tn?.cities.get("chennai")?.counts.total, 6);
  assert.equal(tn?.counts.byFacet.get("civil-contractors"), 5);
  assert.equal(idx.states.get("delhi")?.cities.size, 0); // Delhi is its state's own page
  assert.equal(idx.states.get("delhi")?.counts.total, 3);
});

test("what an address means, and what answers 404", () => {
  const at = (p: string) => { const r = resolve(idx, p.split("/").filter(Boolean)); return !r ? "404" : "redirect" in r ? `->${r.redirect}` : `${r.found.spec.kind}${r.found.page > 1 ? `#${r.found.page}` : ""}`; };
  assert.equal(at("tamil-nadu"), "state");
  assert.equal(at("tamil-nadu/chennai"), "city");
  assert.equal(at("tamil-nadu/civil-contractors"), "state-facet");
  assert.equal(at("tamil-nadu/chennai/civil-contractors"), "city-facet");
  assert.equal(at("trade/civil-contractors"), "facet");
  assert.equal(at("trade/epc-contractors"), "->/contractors/epc-contractors"); // a company type has its category page
  assert.equal(at("tamil-nadu/chennai/civil-contractors/page/2"), "city-facet#2");
  assert.equal(at("tamil-nadu/page/3"), "state#3");
  assert.equal(at("tamil-nadu/page/1"), "404");
  assert.equal(at("tamil-nadu/page/x"), "404");
  // nothing listed: 404
  assert.equal(at("kerala"), "404");
  assert.equal(at("tamil-nadu/coimbatore"), "404");
  assert.equal(at("tamil-nadu/plumbing-contractors"), "404");
  assert.equal(at("tamil-nadu/chennai/plumbing-contractors"), "404");
  assert.equal(at("trade/plumbing-contractors"), "404");
  assert.equal(at("trade/not-a-trade"), "404");
  assert.equal(at("maharashtra/chennai"), "404"); // a city of another state
  assert.equal(at("tamil-nadu/chennai/civil-contractors/extra"), "404");
  assert.equal(at("tamil-nadu/civil-contractors/chennai"), "404");
  assert.equal(at("delhi/delhi"), "->/contractors/delhi");
  assert.equal(at("delhi/delhi/electrical-contractors"), "->/contractors/delhi/electrical-contractors");
});

test("how many companies decides whether a page is offered to search engines", () => {
  assert.equal(treatmentOf(0), "none");
  assert.equal(treatmentOf(1), "thin");
  assert.equal(treatmentOf(2), "thin");
  assert.equal(treatmentOf(3), "index");
  const pages = allPages(idx);
  const by = (p: string) => pages.find((x) => x.path === p);
  assert.equal(by("/contractors/tamil-nadu/chennai/civil-contractors")?.treatment, "index");
  assert.equal(by("/contractors/tamil-nadu/chennai/electrical-contractors")?.treatment, "thin");
  assert.equal(by("/contractors/tamil-nadu/madurai/civil-contractors")?.treatment, "thin");
  assert.equal(by("/contractors/tamil-nadu/coimbatore"), undefined);
  assert.equal(by("/contractors/tamil-nadu/chennai/plumbing-contractors"), undefined);
});

test("every page is its own canonical address, even when it lists the same companies as another", () => {
  const pages = allPages(idx);
  const by = (p: string) => pages.find((x) => x.path === p);
  for (const p of pages) assert.equal(p.canonical, p.path);
  // Madurai's only company is a civil one, and Mumbai holds every company of Maharashtra's list: different searches, so no page names another
  assert.ok(by("/contractors/tamil-nadu/madurai"));
  assert.ok(by("/contractors/maharashtra/mumbai"));
  const map = sitemapPaths(pages);
  assert.ok(map.includes("/contractors/tamil-nadu"));
  assert.ok(map.includes("/contractors/tamil-nadu/chennai/civil-contractors"));
  assert.ok(map.includes("/contractors/trade/civil-contractors"));
  assert.ok(!map.includes("/contractors/tamil-nadu/chennai/electrical-contractors")); // two companies
  assert.equal(new Set(map).size, map.length);
  for (const p of map) assert.ok(!p.endsWith("/"), p);
});

test("every page has its own title and description, and they say the real numbers", () => {
  const pages = allPages(idx);
  assert.equal(duplicateMeta(pages).length, 0, JSON.stringify(duplicateMeta(pages)));
  const tn = idx.states.get("tamil-nadu")!;
  const ch = tn.cities.get("chennai")!;
  const civil = facetOf("civil-contractors")!;
  const t = textOf(idx, { kind: "city-facet", state: tn, city: ch, facet: civil });
  assert.equal(t.title, "Civil Contractors in Chennai, Tamil Nadu | Bidcore");
  assert.equal(t.heading, "Civil Contractors in Chennai");
  assert.match(t.description, /^Find civil contractors in Chennai specializing in .*RCC/);
  assert.match(t.description, /Explore company profiles and contact relevant contractors on Bidcore\./);
  assert.ok(t.description.length <= 200, String(t.description.length));
  assert.ok(t.intro.startsWith("Bidcore lists 4 civil contractors in Chennai, Tamil Nadu."), t.intro);
  assert.ok(t.faqs.length >= 4);
  const state = textOf(idx, { kind: "state", state: tn });
  assert.equal(state.title, "Contractors in Tamil Nadu | Bidcore");
  const nat = textOf(idx, { kind: "facet", facet: civil });
  assert.equal(nat.title, "Civil Contractors in India | Bidcore");
  assert.equal(textOf(idx, { kind: "state", state: tn }, 2).title, "Contractors in Tamil Nadu - Page 2 | Bidcore");
  assert.equal(countOf(idx, { kind: "city-facet", state: tn, city: ch, facet: civil }), 4);
});

test("pages appear by themselves as companies are listed: a new city and a new trade need no page to be made", () => {
  const before = sitemapPaths(allPages(idx));
  assert.ok(!before.includes("/contractors/kerala"));
  assert.ok(!before.includes("/contractors/kerala/kochi"));
  // two Kochi companies: the pages exist for visitors but are kept out of the sitemap
  const t2: TypeRow[] = [...types, { state: "kerala", city: "kochi", type: "General Contractor", n: 2, v: 0 }];
  const f2: FacetRow[] = [...facets, { state: "kerala", city: "kochi", facet: "plumbing-contractors", n: 2, v: 0 }];
  const two = sitemapPaths(allPages(buildIndex(t2, f2, typeFacet)));
  assert.ok(!two.includes("/contractors/kerala"));
  // the third one makes the state, the city and the trade pages eligible
  const t3: TypeRow[] = [...types, { state: "kerala", city: "kochi", type: "General Contractor", n: 3, v: 0 }];
  const f3: FacetRow[] = [...facets, { state: "kerala", city: "kochi", facet: "plumbing-contractors", n: 3, v: 0 }];
  const three = sitemapPaths(allPages(buildIndex(t3, f3, typeFacet)));
  for (const p of ["/contractors/kerala", "/contractors/kerala/kochi", "/contractors/kerala/plumbing-contractors", "/contractors/kerala/kochi/plumbing-contractors", "/contractors/trade/plumbing-contractors"]) assert.ok(three.includes(p), p);
  assert.ok(three.length > before.length);
  for (const p of before) assert.ok(three.includes(p), `${p} is still there`);
});
