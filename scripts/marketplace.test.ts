// Unit tests for the marketplace's pure logic (no database, no network). Run: npm run test:marketplace
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCsv, toCsv } from "../src/lib/marketplace/csv";
import { domainOf, normalizeCin, normalizeEmail, normalizeGstin, normalizeName, normalizePhone, normalizeWebsite, safeUrl, toIndianMobile } from "../src/lib/marketplace/identity";
import { acceptFileRef, checkUpload, sniffMime } from "../src/lib/marketplace/upload-rules";
import { BUSINESS_TYPES, CONSULTANCY_TYPES, DEFAULT_CATEGORIES, SHOP_GROUPS, slugifyText, splitList } from "../src/lib/marketplace/constants";

test("normalizeName treats legal-form variants as the same business", () => {
  assert.equal(normalizeName("ABC Constructions Pvt. Ltd."), normalizeName("A.B.C. Constructions Private Limited"));
  assert.equal(normalizeName("Larsen & Toubro Limited"), normalizeName("Larsen and Toubro Ltd"));
  assert.notEqual(normalizeName("Alpha Infra Pvt Ltd"), normalizeName("Beta Infra Pvt Ltd"));
});

test("domainOf / normalizeWebsite", () => {
  assert.equal(domainOf("https://www.Example.co.in/about"), "example.co.in");
  assert.equal(domainOf("example.com"), "example.com");
  assert.equal(domainOf("not a url"), null);
  assert.equal(normalizeWebsite("example.com/"), "https://example.com");
  assert.equal(normalizeWebsite("localhost"), null);
});

test("identifier validation", () => {
  assert.equal(normalizeGstin("27aapfu0939f1zv"), "27AAPFU0939F1ZV");
  assert.equal(normalizeGstin("12345"), null);
  assert.equal(normalizeCin("l17110mh1973plc019786"), "L17110MH1973PLC019786");
  assert.equal(normalizeCin("nope"), null);
  assert.equal(normalizeEmail(" Sales@Example.com "), "sales@example.com");
  assert.equal(normalizeEmail("bad@"), null);
  assert.equal(normalizePhone("+91 98765 43210"), "+919876543210");
  assert.equal(normalizePhone("123"), null);
});

test("safeUrl only accepts http(s)", () => {
  assert.ok(safeUrl("https://example.com/a.png"));
  assert.equal(safeUrl("javascript:alert(1)"), null);
  assert.equal(safeUrl("data:text/html;base64,AAAA"), null);
  assert.equal(safeUrl(42), null);
});

test("CSV: quotes, commas, newlines and BOM round-trip", () => {
  const rows = [["name", "about"], ['Acme, "Best" Infra', "line one\nline two"], ["Plain", ""]];
  assert.deepEqual(parseCsv(toCsv(rows)), [rows[0], rows[1], ["Plain", ""]]);
  assert.deepEqual(parseCsv("﻿a,b\r\n1,2\r\n"), [["a", "b"], ["1", "2"]]);
  assert.deepEqual(parseCsv("a,b\n\n\n1,2"), [["a", "b"], ["1", "2"]]);
});

test("slugifyText / splitList", () => {
  assert.equal(slugifyText("Electrical & Mechanical Products"), "electrical-and-mechanical-products");
  assert.deepEqual(splitList("Civil, civil ,Roads;\nWater,,"), ["Civil", "Roads", "Water"]);
});

test("default categories: no consultancy, plus tools/safety, unique slugs, valid attribute definitions, shop groups resolve", () => {
  assert.equal(DEFAULT_CATEGORIES.length, 12);
  assert.ok(!DEFAULT_CATEGORIES.some((c) => /consult/i.test(`${c.slug} ${c.name}`)), "consultancy must not be a marketplace category");
  assert.ok(!BUSINESS_TYPES.some((t) => CONSULTANCY_TYPES.includes(t)), "consultancy must not be a marketplace business type");
  for (const g of SHOP_GROUPS) for (const slug of g.slugs) assert.ok(DEFAULT_CATEGORIES.some((c) => c.slug === slug), `${g.key}: unknown category ${slug}`);
  const slugs = DEFAULT_CATEGORIES.flatMap((c) => [c.slug, ...(c.children ?? []).map((x) => x.slug)]);
  assert.equal(new Set(slugs).size, slugs.length, "duplicate category slug");
  for (const a of DEFAULT_CATEGORIES.flatMap((c) => [...(c.attributes ?? []), ...(c.children ?? []).flatMap((x) => x.attributes ?? [])])) {
    assert.ok(a.key && a.label);
    if (a.type === "select") assert.ok(a.options?.length, `${a.key} needs options`);
  }
});

test("uploads are judged by their bytes, not their name or declared type", () => {
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const pdf = Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
  const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  const html = new TextEncoder().encode("<html><script>alert(1)</script></html>");
  assert.equal(sniffMime(png), "image/png");
  assert.equal(checkUpload("logo", png).ok, true);
  assert.equal(checkUpload("brochure", png).ok, false, "an image is not a brochure");
  assert.equal(checkUpload("brochure", pdf).ok, true);
  assert.equal(checkUpload("logo", pdf).ok, false, "a PDF is not a logo");
  assert.equal(checkUpload("logo", svg).ok, false, "SVG can carry scripts and is refused");
  assert.equal(checkUpload("logo", html).ok, false);
  assert.equal(checkUpload("logo", new Uint8Array(0)).ok, false);
  assert.equal(checkUpload("logo", new Uint8Array(1024 * 1024 + 1).fill(0xff)).ok, false, "over 1 MB");
});

test("stored-file references must belong to the same company and purpose", () => {
  const company = "ckabcdefghijklmnopqrstuv";
  const id = "123e4567-e89b-12d3-a456-426614174000";
  assert.equal(acceptFileRef(`/api/marketplace/files/${company}/logo/${id}.png`, company, "logo"), `/api/marketplace/files/${company}/logo/${id}.png`);
  assert.equal(acceptFileRef(`/api/marketplace/files/${company}/logo/${id}.png`, "ckzzzzzzzzzzzzzzzzzzzzzz", "logo"), null, "another company's file");
  assert.equal(acceptFileRef(`/api/marketplace/files/${company}/brochure/${id}.pdf`, company, "logo"), null, "wrong purpose");
  assert.equal(acceptFileRef("/api/marketplace/files/../../etc/passwd", company, "logo"), null);
  assert.equal(acceptFileRef("https://example.com/logo.png", company, "logo"), "https://example.com/logo.png");
  assert.equal(acceptFileRef("http://example.com/logo.png", company, "logo"), null, "plain http refused");
  assert.equal(acceptFileRef("javascript:alert(1)", company, "logo"), null);
});

test("Indian mobile numbers are normalised for SMS verification", () => {
  assert.equal(toIndianMobile("+91 98765 43210"), "919876543210");
  assert.equal(toIndianMobile("098765-43210"), "919876543210");
  assert.equal(toIndianMobile("9876543210"), "919876543210");
  assert.equal(toIndianMobile("044 2345 6789"), null, "landline");
  assert.equal(toIndianMobile("+1 415 555 0100"), null, "non-Indian");
  assert.equal(toIndianMobile(null), null);
});
