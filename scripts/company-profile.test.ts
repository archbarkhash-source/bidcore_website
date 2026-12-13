// Unit tests for a company profile's extras (no database, no network).
import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_IMAGE_BYTES, parseImage, parseKeywords, parseProduct, parseProfile, rateText } from "../src/lib/company-profile-core";

const dataUrl = (bytes: number[] | Buffer, type = "image/png") => `data:${type};base64,${Buffer.from(bytes as number[]).toString("base64")}`;

test("keywords are split on commas and repeats are dropped", () => {
  assert.deepEqual(parseKeywords("Flooring Contractor, Epoxy; epoxy,,\nVinyl"), ["Flooring Contractor", "Epoxy", "Vinyl"]);
  assert.equal(parseKeywords(Array.from({ length: 30 }, (_, i) => `k${i}`)).length, 20);
  assert.deepEqual(parseKeywords(undefined), []);
});

test("the radius is whole kilometres or nothing", () => {
  const ok = parseProfile({ keywords: "Epoxy", radius_km: "50" });
  assert.deepEqual(ok.ok && ok.value, { keywords: ["Epoxy"], radius_km: 50 });
  assert.equal(parseProfile({ radius_km: "" }).ok, true);
  for (const r of ["0", "-5", "2.5", "100000", "near"]) assert.equal(parseProfile({ radius_km: r }).ok, false, r);
});

test("a product has a name; a rate is a number or left empty", () => {
  const p = parseProduct({ name: "Vinyl sheet", rate: "₹ 1,250.50", unit: "sq.ft", kind: "product" });
  assert.equal(p.ok && p.value.rate, 1250.5);
  assert.equal(p.ok && rateText(p.value), "₹ 1,250.5 / sq.ft");
  const free = parseProduct({ name: "Floor laying", kind: "service", unit: "sq.ft" });
  assert.deepEqual(free.ok && [free.value.rate, free.value.unit, free.value.kind], [null, null, "service"]);
  assert.equal(free.ok && rateText(free.value), "Rate on request");
  assert.equal(parseProduct({ name: "" }).ok, false);
  assert.equal(parseProduct({ name: "x", rate: "cheap" }).ok, false);
});

test("a picture is accepted by its own first bytes only", () => {
  assert.equal(parseImage(dataUrl([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])).ok, true);
  const jpg = parseImage(dataUrl([0xff, 0xd8, 0xff, 0xe0], "image/png"));
  assert.equal(jpg.ok && jpg.value.mime, "image/jpeg");
  assert.equal(parseImage(dataUrl(Buffer.from("RIFF0000WEBPVP8 "), "image/webp")).ok, true);
  assert.equal(parseImage(dataUrl(Buffer.from("<svg onload=alert(1)>"), "image/svg+xml")).ok, false);
  assert.equal(parseImage(dataUrl(Buffer.from("<html>"), "image/png")).ok, false);
  assert.equal(parseImage("https://example.com/a.png").ok, false);
  const big = Buffer.alloc(MAX_IMAGE_BYTES + 1);
  big.set([0xff, 0xd8, 0xff]);
  assert.equal(parseImage(dataUrl(big, "image/jpeg")).ok, false);
});

test("every company type can pick the fifteen core trades, contractors see them first", async () => {
  const { CORE_TRADES, tradesFor } = await import("../src/lib/data");
  assert.equal(CORE_TRADES.length, 15);
  assert.deepEqual(tradesFor("General Contractor").slice(0, 15), [...CORE_TRADES]);
  for (const type of ["Supplier", "Consultant", "Architect", "Developer", "Specialty Contractor", null]) {
    const list = tradesFor(type);
    for (const t of CORE_TRADES) assert.ok(list.includes(t), `${type}: ${t}`);
    assert.equal(new Set(list).size, list.length, "no trade twice");
  }
});
