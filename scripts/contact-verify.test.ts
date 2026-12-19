import assert from "node:assert/strict";
import { test } from "node:test";
import { createHmac } from "node:crypto";
import {
  CODE_MINUTES, DEPARTMENTS, cleanDepartment, cleanEmailCode, codeInMessage, contactStatus, displayMobile, hashCode, hashesEqual, inboundMessages, makeEmailCode, makeMobileCode, mayPublish, normalizeEmail,
  normalizeMobile, parsePocInput, publicPart, verifyMetaSignature, whatsappLink, type PocState,
} from "../src/lib/contact-verify-core";

const state = (o: Partial<PocState> = {}): PocState => ({ origin: "user", isPrimary: false, emailVerifiedAt: null, mobileVerifiedAt: null, consentAt: null, visible: true, ...o });
const now = new Date();

test("any e-mail provider is accepted, a malformed address is not", () => {
  for (const e of ["a@gmail.com", "B@Outlook.com", "c@yahoo.co.in", "d@shreebuilders.co.in", " e@x.io "]) assert.ok(normalizeEmail(e), e);
  assert.equal(normalizeEmail("B@Outlook.com"), "b@outlook.com");
  for (const e of ["", "nope", "a@b", "a b@c.com", "a@b.com, c@d.com", "<a@b.com>", 5]) assert.equal(normalizeEmail(e), null, String(e));
});

test("mobile numbers become digits with a country code, and wrong ones are refused", () => {
  assert.equal(normalizeMobile("98765 43210"), "919876543210");
  assert.equal(normalizeMobile("+91 98765-43210"), "919876543210");
  assert.equal(normalizeMobile("09876543210"), "919876543210");
  assert.equal(normalizeMobile("919876543210"), "919876543210");
  assert.equal(normalizeMobile("+971 50 123 4567"), "971501234567");
  assert.equal(normalizeMobile("0097150 123 4567"), "971501234567");
  for (const m of ["12345", "5876543210", "+91 5876543210", "98765432", "abcdefghij", "", "+1", "9876543210123456789"]) assert.equal(normalizeMobile(m), null, m);
  assert.equal(displayMobile("919876543210"), "+91 98765 43210");
  assert.equal(displayMobile("971501234567"), "+971501234567");
});

test("a POC needs name, designation, e-mail and mobile; the department is never required", () => {
  const ok = parsePocInput({ fullName: "Ravi Kumar", designation: "Estimation Manager", email: "ravi@gmail.com", mobile: "98765 43210" });
  assert.ok(ok.ok);
  if (ok.ok) assert.equal(ok.value.department, null);
  for (const [field, patch] of [["fullName", { fullName: "" }], ["designation", { designation: " " }], ["email", { email: "x" }], ["mobile", { mobile: "12" }]] as const) {
    const r = parsePocInput(Object.assign({ fullName: "Ravi Kumar", designation: "MD", email: "a@b.in", mobile: "9876543210" } as Record<string, unknown>, patch));
    assert.ok(!r.ok && r.field === field, field);
  }
  const bad = parsePocInput({ fullName: "Ravi Kumar", designation: "MD", email: "a@b.in", mobile: "9876543210", department: "Piracy" });
  assert.ok(!bad.ok && bad.field === "department");
  for (const d of DEPARTMENTS) assert.deepEqual(cleanDepartment(d), { ok: true, value: d });
  assert.equal(DEPARTMENTS.length, 12);
  assert.deepEqual(cleanDepartment(""), { ok: true, value: null });
});

test("codes: e-mail is 6 digits, the WhatsApp code is BC- and six easy characters, and each is found in what the user typed or sent", () => {
  for (let i = 0; i < 100; i++) {
    assert.match(makeEmailCode(), /^\d{6}$/);
    assert.match(makeMobileCode(), /^BC-[A-HJKMNP-Z2-9]{6}$/);
  }
  assert.equal(cleanEmailCode("123 456"), "123456");
  assert.equal(cleanEmailCode("12345"), null);
  assert.equal(codeInMessage("Verify my mobile number on Bidcore: BC-7K3Q9M"), "BC-7K3Q9M");
  assert.equal(codeInMessage("verify bc-7k3q9m please"), "BC-7K3Q9M");
  assert.equal(codeInMessage("BC 7K3Q9M"), "BC-7K3Q9M");
  assert.equal(codeInMessage("hello"), null);
  assert.equal(codeInMessage("BC-7K3Q9"), null);
  assert.equal(codeInMessage("BC-0000OI"), null); // the look-alike characters are not in the alphabet
  assert.equal(codeInMessage("x".repeat(2000)), null);
});

test("a code is tied to its contact: the same code for another POC or address does not match", () => {
  const a = hashCode("s", "email", "123456", "7|a@b.in");
  assert.ok(hashesEqual(a, hashCode("s", "email", "123456", "7|a@b.in")));
  assert.ok(!hashesEqual(a, hashCode("s", "email", "123456", "8|a@b.in")));
  assert.ok(!hashesEqual(a, hashCode("s", "email", "123456", "7|c@d.in")));
  assert.ok(!hashesEqual(a, hashCode("other", "email", "123456", "7|a@b.in")));
  assert.ok(!hashesEqual(a, hashCode("s", "mobile", "123456", "7|a@b.in")));
  assert.ok(!a.includes("123456"));
  assert.equal(CODE_MINUTES, 5);
});

test("the WhatsApp webhook signature is checked with the app secret", () => {
  const body = JSON.stringify({ entry: [] });
  const good = "sha256=" + createHmac("sha256", "appsecret").update(body).digest("hex");
  assert.ok(verifyMetaSignature(body, good, "appsecret"));
  assert.ok(!verifyMetaSignature(body + " ", good, "appsecret")); // a changed body
  assert.ok(!verifyMetaSignature(body, good, "wrong"));
  assert.ok(!verifyMetaSignature(body, "sha256=abc", "appsecret"));
  assert.ok(!verifyMetaSignature(body, null, "appsecret"));
  assert.ok(!verifyMetaSignature(body, good, undefined)); // no secret set: nothing is accepted
  assert.ok(!verifyMetaSignature(body, good.replace("sha256=", ""), "appsecret"));
});

test("only text messages from a phone number are read from a webhook call", () => {
  const body = {
    entry: [{ changes: [{ value: { messages: [
      { id: "wamid.1", from: "919876543210", type: "text", text: { body: "BC-ABCDEF" } },
      { id: "wamid.2", from: "919876543210", type: "image" },
      { id: "wamid.3", from: "not-a-number", type: "text", text: { body: "x" } },
      { from: "919876543210", type: "text", text: { body: "no id" } },
    ] } }, { value: { statuses: [{ id: "s" }] } }] }],
  };
  assert.deepEqual(inboundMessages(body), [{ id: "wamid.1", from: "919876543210", text: "BC-ABCDEF" }]);
  assert.deepEqual(inboundMessages(null), []);
  assert.deepEqual(inboundMessages({ entry: "x" }), []);
  const link = whatsappLink("+91 98765 00000", "BC-ABCDEF");
  assert.match(link, /^https:\/\/wa\.me\/919876500000\?text=/);
  assert.match(decodeURIComponent(link), /BC-ABCDEF$/);
});

test("statuses stay separate: admin created, verification pending, contact verified", () => {
  assert.equal(contactStatus({ origin: "admin", emailVerifiedAt: now, mobileVerifiedAt: now }), "admin_created"); // an admin contact never becomes Contact Verified
  assert.equal(contactStatus({ origin: "user", emailVerifiedAt: null, mobileVerifiedAt: null }), "verification_pending");
  assert.equal(contactStatus({ origin: "user", emailVerifiedAt: now, mobileVerifiedAt: null }), "verification_pending");
  assert.equal(contactStatus({ origin: "user", emailVerifiedAt: now, mobileVerifiedAt: now }), "contact_verified");
});

test("what is public: one verified channel at a time", () => {
  const primary = (o: Partial<PocState>) => publicPart(state({ isPrimary: true, ...o }));
  assert.deepEqual(primary({}), { name: false, email: false, mobile: false }); // pending: nothing
  assert.deepEqual(primary({ emailVerifiedAt: now }), { name: true, email: true, mobile: false }); // e-mail only
  assert.deepEqual(primary({ mobileVerifiedAt: now }), { name: true, email: false, mobile: true }); // mobile only
  assert.deepEqual(primary({ emailVerifiedAt: now, mobileVerifiedAt: now }), { name: true, email: true, mobile: true });
  assert.deepEqual(primary({ emailVerifiedAt: now, visible: false }), { name: false, email: false, mobile: false });
  // an additional POC also needs the owner's consent
  assert.deepEqual(publicPart(state({ emailVerifiedAt: now, mobileVerifiedAt: now })), { name: false, email: false, mobile: false });
  assert.deepEqual(publicPart(state({ emailVerifiedAt: now, consentAt: now })), { name: true, email: true, mobile: false });
  // admin contacts are shown as entered, unless hidden
  assert.deepEqual(publicPart(state({ origin: "admin" })), { name: true, email: true, mobile: true });
  assert.deepEqual(publicPart(state({ origin: "admin", visible: false })), { name: false, email: false, mobile: false });
});

test("a new company is published only when both channels of its primary contact are verified", () => {
  assert.ok(!mayPublish(null));
  assert.ok(!mayPublish({ emailVerifiedAt: now, mobileVerifiedAt: null }));
  assert.ok(!mayPublish({ emailVerifiedAt: null, mobileVerifiedAt: now }));
  assert.ok(mayPublish({ emailVerifiedAt: now, mobileVerifiedAt: now }));
});
