// Unit tests for the tender contact and company admin rules (no database, no network).
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCompanyInput, parseVerificationNote } from "../src/lib/admin-companies-core";
import { parseTenderInput } from "../src/lib/admin-tenders-core";
import { pickTenderContact, type CompanyCandidate } from "../src/lib/tender-contact-core";

const company: CompanyCandidate = { slug: "acme-pune", name: "Acme Builders Pvt. Ltd.", type: "Developer", city: "Pune", website: "https://acme.in", contact_name: "Asha Rao", designation: "Manager", email: "asha@acme.in", phone: "+91 9876543210", tender_hidden: false };
const tender = { organization: "ACME BUILDERS PVT LTD", government: false, detail: {} };

test("a private tender shows the profile of the company with the same name", () => {
  const c = pickTenderContact(tender, [company]);
  assert.equal(c?.name, "Asha Rao");
  assert.equal(c?.email, "asha@acme.in");
  assert.equal(c?.companySlug, "acme-pune");
  assert.equal(c?.fromProfile, true);
});

test("no company is attached to a government tender, a different name, a name two companies carry, or a company kept off tenders", () => {
  assert.equal(pickTenderContact({ ...tender, government: true }, [company]), null);
  assert.equal(pickTenderContact({ ...tender, organization: "Acme Builders" }, [company]), null);
  assert.equal(pickTenderContact({ ...tender, organization: null }, [company]), null);
  assert.equal(pickTenderContact(tender, [company, { ...company, slug: "other" }]), null);
  assert.equal(pickTenderContact(tender, [{ ...company, tender_hidden: true }]), null);
});

test("a contact typed on the tender wins and is not mixed with the profile", () => {
  const c = pickTenderContact({ ...tender, detail: { contact_name: "Ravi", contact_email: "ravi@acme.in" } }, [company]);
  assert.deepEqual([c?.name, c?.email, c?.phone, c?.fromProfile], ["Ravi", "ravi@acme.in", null, false]);
  assert.equal(pickTenderContact({ ...tender, government: true, detail: { contact_phone: "020 2612 3456" } }, [])?.phone, "020 2612 3456");
});

test("the tender form checks the contact email and phone", () => {
  const base = { title: "Boundary wall works" };
  const ok = parseTenderInput({ ...base, contact_name: " Ravi ", contact_email: "Ravi@Acme.in", contact_phone: "+91 98765-43210" });
  assert.equal(ok.ok && ok.value.contact_name, "Ravi");
  assert.equal(ok.ok && ok.value.contact_email, "ravi@acme.in");
  for (const [field, value] of [["contact_email", "ravi@"], ["contact_phone", "call me"]]) {
    const bad = parseTenderInput({ ...base, [field]: value });
    assert.equal(bad.ok === false && bad.field, field);
  }
});

test("the admin's company form needs a name, type and city and refuses a bad email, phone or website", () => {
  const base = { name: "Acme Builders", type: "Developer", city: "Pune", address: "Plot 12, MIDC", phone: "+91 98765 43210", email: "info@acme.in" };
  const ok = parseCompanyInput({ ...base, website: "www.acme.in/about", trades: "Civil, MEP,", designation: "Manager" });
  assert.equal(ok.ok && ok.value.website, "https://acme.in");
  assert.deepEqual(ok.ok && ok.value.trades, ["Civil", "MEP"]);
  assert.equal(ok.ok && ok.value.designation, null); // a designation with nobody's name says nothing
  assert.equal(ok.ok && ok.value.country, "India");
  for (const [field, value] of [["name", ""], ["type", "Bank"], ["city", " "], ["email", "x@"], ["email", ""], ["phone", "12"], ["phone", ""], ["address", " "], ["website", "javascript:alert(1)"]]) {
    const bad = parseCompanyInput({ ...base, [field]: value });
    assert.equal(bad.ok === false && bad.field, field, `${field}=${value}`);
  }
});

test("the Verified badge needs a written note of how the company was checked", () => {
  assert.deepEqual(parseVerificationNote("  GSTIN   and website checked "), { ok: true, note: "GSTIN and website checked" });
  assert.equal(parseVerificationNote("").ok, false);
  assert.equal(parseVerificationNote("ok").ok, false);
  assert.equal(parseVerificationNote(undefined).ok, false);
  assert.equal(parseVerificationNote("x".repeat(500)).ok && parseVerificationNote("x".repeat(500)).ok, true);
});
