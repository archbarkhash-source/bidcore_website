import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_TEMPLATES, bodyToHtml, cleanBody, cleanOutreachNote, cleanSubject, isMailKind, isOutreachChannel, outreachKey, parseOutreachSaved, renderTemplate, sendProblem, verificationGaps } from "../src/lib/admin-mail-core";
import { RESET_CODE_DIGITS, cleanResetCode, hashResetCode, makeResetCode, maskEmail, resetCodeMatches } from "../src/lib/admin-reset-core";

const vars = { company: "Shree Builders", percent: 45, missing: ["Add a logo (+10%)", "Add your products (+15%)"], link: "https://www.bidcore.in/my-company" };

test("the standard completion e-mail is filled in for one company", () => {
  const m = renderTemplate(DEFAULT_TEMPLATES.completion, vars);
  assert.match(m.subject, /45% done/);
  assert.match(m.body, /Shree Builders is listed on Bidcore/);
  assert.match(m.body, /- Add a logo \(\+10%\)\n- Add your products \(\+15%\)/);
  assert.match(m.body, /https:\/\/www\.bidcore\.in\/my-company/);
  assert.doesNotMatch(m.body, /\{(company|percent|missing|link|note)\}/);
});

test("a note is put in only when there is one, and an unknown {word} stays visible", () => {
  const none = renderTemplate({ subject: "s", body: "A\n\n{note}B {oops}" }, vars);
  assert.equal(none.body, "A\n\nB {oops}");
  const some = renderTemplate({ subject: "s", body: "A\n\n{note}B" }, { ...vars, note: "Please hurry" });
  assert.equal(some.body, "A\n\nPlease hurry\n\nB");
});

test("a profile with nothing missing says so instead of printing an empty list", () => {
  const m = renderTemplate({ subject: "s", body: "{missing}" }, { ...vars, missing: [] });
  assert.match(m.body, /nothing/);
});

test("the verification e-mail lists what is missing for the badge", () => {
  const gaps = verificationGaps({ address: null, pincode: null, phone: "9876543210", email: "a@b.in", website: null, contact_name: "Ravi", designation: null, gstin: null, udyam: null });
  assert.deepEqual(gaps.length, 4);
  assert.ok(gaps.some((g) => /GSTIN/.test(g)));
  assert.ok(gaps.some((g) => /address/i.test(g)));
  assert.ok(gaps.some((g) => /website/i.test(g)));
  assert.ok(gaps.some((g) => /designation/.test(g)));
  const full = verificationGaps({ address: "1 Road", pincode: "400001", phone: "1", email: "a@b.in", website: "b.in", contact_name: "R", designation: "MD", gstin: "27AAAAA0000A1Z5", udyam: null });
  assert.deepEqual(full, []);
  const m = renderTemplate(DEFAULT_TEMPLATES.verification, { ...vars, missing: gaps });
  assert.match(m.body, /Shree Builders the Verified badge/);
});

test("what the admin typed is cleaned, and an e-mail that cannot be sent says why", () => {
  assert.equal(cleanSubject("Hello\r\nBcc: x@y.com"), "Hello Bcc: x@y.com"); // no header injection through a line break
  assert.equal(cleanBody("a\r\nb\u0000c"), "a\nbc");
  assert.equal(cleanSubject(5), "");
  assert.ok(sendProblem("not an address", "s", "b"));
  assert.ok(sendProblem("a@b.in", "", "b"));
  assert.ok(sendProblem("a@b.in", "s", ""));
  assert.equal(sendProblem("a@b.in", "s", "b"), null);
  assert.ok(sendProblem("a@b.in\nbcc: c@d.in", "s", "b"));
});

test("the HTML of an edited e-mail cannot carry markup of its own", () => {
  const h = bodyToHtml('Hi <script>alert(1)</script>\n\nOpen https://www.bidcore.in/x?a=1&b=2. javascript:alert(1)');
  assert.doesNotMatch(h, /<script>/);
  assert.match(h, /&lt;script&gt;/);
  assert.match(h, /<a href="https:\/\/www\.bidcore\.in\/x\?a=1&amp;b=2">/);
  assert.doesNotMatch(h, /href="javascript/);
  assert.equal((h.match(/<p>/g) ?? []).length, 2);
});

test("outreach: channels, notes and the admin's saved texts", () => {
  assert.ok(isOutreachChannel("WhatsApp"));
  assert.ok(!isOutreachChannel("Carrier pigeon"));
  assert.equal(cleanOutreachNote("x".repeat(900)).length, 600);
  assert.deepEqual(parseOutreachSaved('{"email":"Hi","evil":"x","subject":5}'), { email: "Hi" });
  assert.deepEqual(parseOutreachSaved("not json"), {});
  assert.deepEqual(parseOutreachSaved(null), {});
  assert.equal(outreachKey("/free-listing"), "outreach:free-listing");
  assert.ok(isMailKind("completion") && isMailKind("verification") && !isMailKind("outreach"));
});

test("reset code: right length, only digits, never stored in the clear, compared by hash", () => {
  for (let i = 0; i < 50; i++) assert.match(makeResetCode(), new RegExp(`^\\d{${RESET_CODE_DIGITS}}$`));
  assert.equal(cleanResetCode("1234 5678"), "12345678");
  assert.equal(cleanResetCode("1234-5678"), "12345678");
  assert.equal(cleanResetCode("1234567"), null);
  assert.equal(cleanResetCode("1234567a"), null);
  assert.equal(cleanResetCode(12345678), null);
  const h = hashResetCode("12345678", "secret");
  assert.ok(!h.includes("12345678"));
  assert.ok(resetCodeMatches("12345678", h, "secret"));
  assert.ok(!resetCodeMatches("12345679", h, "secret"));
  assert.ok(!resetCodeMatches("12345678", h, "other secret"));
});

test("the address the code went to is masked on screen", () => {
  assert.equal(maskEmail("barkha@bidcoreai.com"), "b*****@bidcoreai.com");
  assert.match(maskEmail("ab@x.in"), /^a\*+@x\.in$/);
  assert.equal(maskEmail("nonsense"), "the owner's e-mail address");
});
