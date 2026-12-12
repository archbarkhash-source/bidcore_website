import assert from "node:assert/strict";
import { test } from "node:test";
import { activeFilters, effectiveSort, rupees, tendersHref } from "../src/lib/tender-search";

test("best match is the default only while searching", () => {
  assert.equal(effectiveSort({}), "newest");
  assert.equal(effectiveSort({ q: "road" }), "relevance");
  assert.equal(effectiveSort({ keywords: "painting" }), "relevance");
  assert.equal(effectiveSort({ q: "road", sort: "value_high" }), "value_high");
  assert.equal(effectiveSort({ sort: "relevance" }), "newest"); // nothing to match against
  assert.equal(effectiveSort({ sort: "'; DROP TABLE x" }), "newest");
});

test("rupee amounts are read with commas and the sign", () => {
  assert.equal(rupees("10,00,000"), 1000000);
  assert.equal(rupees("₹ 500000"), 500000);
  assert.equal(rupees(""), undefined);
  assert.equal(rupees("ten lakh"), undefined);
  assert.equal(rupees("-5"), undefined);
});

test("addresses leave the defaults out and go back to page 1", () => {
  assert.equal(tendersHref({ status: "open", page: "3", role: "gc" }), "/tenders");
  assert.equal(tendersHref({ state: "Kerala", page: "3" }, { status: "closed" }), "/tenders?state=Kerala&status=closed");
  assert.equal(tendersHref({ state: "Kerala" }, { page: "2" }), "/tenders?state=Kerala&page=2");
  assert.equal(tendersHref({ role: "sub", keywords: "paint" }), "/tenders?role=sub&keywords=paint");
});

test("each filter in use can be removed on its own", () => {
  const tags = activeFilters({ q: "road", keywords: "paint,steel", state: "Kerala", value_min: "10000000", status: "closed" });
  assert.deepEqual(tags.map((t) => t.label), ["Search: road", "Keyword: paint", "Keyword: steel", "Kerala", "Over ₹1 crore"]);
  assert.equal(tags[1].href, "/tenders?q=road&keywords=steel&state=Kerala&value_min=10000000&status=closed");
  assert.equal(activeFilters({ status: "all", sort: "value_low" }).length, 0);
});

test("government / private shows as a removable tag", () => {
  assert.deepEqual(activeFilters({ type: "government" }), [{ key: "type", label: "Government tenders", href: "/tenders" }]);
  assert.deepEqual(activeFilters({ type: "psu" }), [{ key: "type", label: "Government/PSUs tenders", href: "/tenders" }]);
  assert.deepEqual(activeFilters({ type: "anything" }), []);
});

test("the path above the search follows the filters, and every step but the last is a search", async () => {
  const { searchPath, tenderPath } = await import("../src/lib/tender-search");
  assert.deepEqual(searchPath({}), [{ label: "Tenders" }]);
  assert.deepEqual(searchPath({ category: "Roads & Highways", state: "Maharashtra", city: "Pune", q: "bridge" }), [
    { label: "Tenders", href: "/tenders" },
    { label: "Roads & Highways", href: "/tenders?category=Roads+%26+Highways" },
    { label: "Maharashtra", href: "/tenders?category=Roads+%26+Highways&state=Maharashtra" },
    { label: "Pune", href: "/tenders?category=Roads+%26+Highways&state=Maharashtra&city=Pune" },
    { label: "“bridge”" },
  ]);
  assert.deepEqual(searchPath({ type: "government" }), [{ label: "Tenders", href: "/tenders" }, { label: "Government" }]);
  const t = { category: "Ports / Maritime", state: "Karnataka", city: "Bengaluru", reference_no: "2026_Infrastr_94284_1", title: "A tender" };
  assert.deepEqual(tenderPath(t), [
    { label: "Tenders", href: "/tenders" },
    { label: "Ports / Maritime", href: "/tenders?category=Ports+%2F+Maritime" },
    { label: "Bengaluru", href: "/tenders?category=Ports+%2F+Maritime&city=Bengaluru" },
    { label: "2026_Infrastr_94284_1" },
  ]);
  assert.deepEqual(tenderPath({ ...t, category: null, city: null, reference_no: null }), [
    { label: "Tenders", href: "/tenders" },
    { label: "Karnataka", href: "/tenders?state=Karnataka" },
    { label: "A tender" },
  ]);
});
