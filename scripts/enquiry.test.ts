// Unit tests for business details and enquiries (no database, no network).
import assert from "node:assert/strict";
import { test } from "node:test";
import { maskGstin, maskUdyam, parseBusiness } from "../src/lib/company-profile-core";
import { enquiryMail, parseEnquiry } from "../src/lib/enquiry-core";

test("business details keep only listed choices and well-formed numbers", () => {
  const ok = parseBusiness({ established: "2020", employees: "Up to 10 people", turnover: "a lot", gstin: " 33abcde1234f1zk ", udyam: "udyam-tn-02-0012329", payment_modes: ["UPI", "Barter"], property_types: ["Commercial"] }, 2026);
  assert.deepEqual(ok.ok && ok.value, { summary: null, project_min: null, project_max: null, address: null, established: 2020, employees: "Up to 10 people", turnover: null, gstin: "33ABCDE1234F1ZK", udyam: "UDYAM-TN-02-0012329", payment_modes: ["UPI"], property_types: ["Commercial"] });
  assert.equal(parseBusiness({}, 2026).ok, true);
  for (const bad of [{ established: "1700" }, { established: "2027" }, { gstin: "33ABC" }, { udyam: "12345" }]) assert.equal(parseBusiness(bad, 2026).ok, false, JSON.stringify(bad));
});

test("a GSTIN and a Udyam number are shown only partly", () => {
  assert.equal(maskGstin("33ABCDE1234F1ZK"), "33**********1ZK");
  assert.equal(maskUdyam("UDYAM-TN-02-0012329"), "UDYAM-TN-**-*****29");
  assert.equal(maskGstin("short"), null);
  assert.equal(maskUdyam(null), null);
});

test("an enquiry needs a company and a message", () => {
  const ok = parseEnquiry({ slug: "acme", product_id: "7", quantity: " 2,000\n sq.ft ", message: "Please quote for epoxy flooring." });
  assert.deepEqual(ok.ok && ok.value, { slug: "acme", product_id: 7, quantity: "2,000 sq.ft", message: "Please quote for epoxy flooring." });
  assert.equal(parseEnquiry({ slug: "acme", message: "hi" }).ok, false);
  assert.equal(parseEnquiry({ message: "Please quote for epoxy flooring." }).ok, false);
});

test("the e-mail escapes what the sender typed and keeps the subject on one line", () => {
  const m = enquiryMail({ company: "Acme\r\nBcc: x@y.z", profileUrl: "https://www.bidcore.in/contractor/acme", product: "Epoxy (₹ 38 / sq.ft)", quantity: null, message: "<script>alert(1)</script> quote please", from: { name: "A", companyName: "B & Co", email: "a@b.co", phone: null } });
  assert.doesNotMatch(m.subject, /[\r\n]/);
  assert.doesNotMatch(m.html, /<script>/);
  assert.match(m.html, /B &amp; Co/);
  assert.match(m.text, /reply to this email/);
  assert.doesNotMatch(m.text, /Phone:|Quantity/);
});
