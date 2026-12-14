import assert from "node:assert/strict";
import test from "node:test";
import { companyJsonLd, seoDescription, seoTitle, type SeoCompany } from "../src/lib/company-seo";

const c: SeoCompany = { slug: "bharani-engineers-and-contractors-chennai", name: "Bharani Engineers & Contractors", type: "General Contractor", city: "Chennai", state: "Tamil Nadu", trades: ["Civil", "Buildings"], keywords: ["civil", "False Ceiling"], website: "bharani.example", summary: null, logo_url: null, verified: true };

test("the page title starts with the company name, then what it is and where", () => {
  assert.equal(seoTitle(c), "Bharani Engineers & Contractors - General Contractor in Chennai, Tamil Nadu | Bidcore");
  assert.equal(seoTitle({ ...c, type: null, city: null, state: null }), "Bharani Engineers & Contractors | Bidcore");
});

test("the description says what the company does and stays short", () => {
  const d = seoDescription(c);
  assert.match(d, /^Bharani Engineers & Contractors is a general contractor in Chennai, Tamil Nadu, verified by Bidcore\./);
  assert.match(d, /Work: Civil, Buildings, False Ceiling\./);
  assert.ok(seoDescription({ ...c, summary: "x ".repeat(400) }).length <= 300);
});

test("the structured data names the business and the place and carries no contact detail", () => {
  const [biz, crumbs] = companyJsonLd(c, "https://www.bidcore.in");
  assert.equal(biz["@type"], "GeneralContractor");
  assert.equal(biz.url, "https://www.bidcore.in/contractor/bharani-engineers-and-contractors-chennai");
  assert.deepEqual(biz.address, { "@type": "PostalAddress", addressLocality: "Chennai", addressRegion: "Tamil Nadu", addressCountry: "IN" });
  assert.deepEqual(biz.sameAs, ["https://bharani.example"]);
  assert.ok(!/telephone|email/i.test(JSON.stringify(biz)));
  assert.equal((crumbs.itemListElement as unknown[]).length, 3);
});
