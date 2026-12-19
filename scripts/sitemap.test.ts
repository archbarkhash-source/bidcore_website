import test from "node:test";
import assert from "node:assert/strict";
import { SITEMAP_MAX_URLS, chunkEntries, fileNumber, indexXml, perFile, urlsetXml } from "../src/lib/sitemap-core";

test("a sitemap file never holds more than the limit, and growth starts a new file", () => {
  assert.ok(SITEMAP_MAX_URLS <= 50000);
  const mk = (n: number) => Array.from({ length: n }, (_, i) => ({ url: `https://x.test/${i}` }));
  assert.equal(chunkEntries(mk(0)).length, 1); // an empty sitemap is still one file
  assert.equal(chunkEntries(mk(5)).length, 1);
  assert.equal(chunkEntries(mk(SITEMAP_MAX_URLS)).length, 1);
  const two = chunkEntries(mk(SITEMAP_MAX_URLS + 1));
  assert.equal(two.length, 2);
  assert.equal(two[0].length, SITEMAP_MAX_URLS);
  assert.equal(two[1].length, 1);
  const six = chunkEntries(mk(SITEMAP_MAX_URLS * 5 + 7));
  assert.equal(six.length, 6);
  assert.ok(six.every((f) => f.length <= SITEMAP_MAX_URLS));
  assert.equal(six.flat().length, SITEMAP_MAX_URLS * 5 + 7); // nothing lost, nothing repeated
  assert.equal(new Set(six.flat().map((e) => e.url)).size, SITEMAP_MAX_URLS * 5 + 7);
  assert.equal(chunkEntries(mk(10), 3).map((f) => f.length).join(","), "3,3,3,1");
});

test("the XML is escaped and has the fields search engines read", () => {
  const xml = urlsetXml([{ url: "https://x.test/a?b=1&c=<2>", lastModified: new Date("2026-12-19T10:00:00Z"), changeFrequency: "weekly", priority: 0.7 }, { url: "https://x.test/b" }]);
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(xml.includes('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'));
  assert.ok(xml.includes("<loc>https://x.test/a?b=1&amp;c=&lt;2&gt;</loc>"));
  assert.ok(xml.includes("<lastmod>2026-12-19T10:00:00.000Z</lastmod>"));
  assert.ok(xml.includes("<changefreq>weekly</changefreq><priority>0.7</priority>"));
  assert.ok(xml.includes("<url><loc>https://x.test/b</loc></url>"));
  const bad = urlsetXml([{ url: "https://x.test/c", lastModified: "not a date" }]);
  assert.ok(!bad.includes("lastmod"));
});

test("the index names every file, and a file name is read back to its number", () => {
  const xml = indexXml("https://www.bidcore.in", 3, new Date("2026-12-19T00:00:00Z"));
  assert.ok(xml.includes("<sitemapindex"));
  for (const n of [1, 2, 3]) assert.ok(xml.includes(`<loc>https://www.bidcore.in/sitemaps/${n}.xml</loc>`));
  assert.ok(!xml.includes("/sitemaps/4.xml"));
  assert.equal(fileNumber("1.xml"), 1);
  assert.equal(fileNumber("12.xml"), 12);
  for (const bad of ["0.xml", "x.xml", "1", "1.xml.gz", "../1.xml", "-1.xml", "01a.xml", "100000.xml"]) assert.equal(fileNumber(bad), null, bad);
});

test("the file size can only be changed to something safe", () => {
  assert.equal(perFile(undefined), SITEMAP_MAX_URLS);
  assert.equal(perFile("100"), 100);
  for (const bad of ["", "abc", "10", "50000", "49001", "-5", "1.5"]) assert.equal(perFile(bad), SITEMAP_MAX_URLS, bad);
});
