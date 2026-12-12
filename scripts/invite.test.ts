// Inviting people to Tender Connect from a member's own network. Run with the other tests.
import assert from "node:assert/strict";
import { test } from "node:test";
import { inviteLink, inviteText, isInviteCode, newInviteCode, parseInviteEmails, shareLinks } from "../src/lib/invite-core";
import { emailHash, optOutHashFromToken, optOutToken } from "../src/lib/invite-hash";

test("an invite code is eight readable characters and the link carries it", () => {
  for (let i = 0; i < 100; i++) assert.ok(isInviteCode(newInviteCode()));
  assert.equal(isInviteCode("ABCD123"), false);
  assert.equal(isInviteCode("ABCD1O23"), false);
  assert.equal(inviteLink("https://www.bidcore.in/", "ABCD2345"), "https://www.bidcore.in/sign-in?product=tender-connect&ref=ABCD2345");
  assert.equal(inviteLink("https://www.bidcore.in", null), "https://www.bidcore.in/sign-in?product=tender-connect");
});

test("typed addresses: separators, duplicates, own address, malformed and personal mailboxes are sorted out", () => {
  const p = parseInviteEmails("a@acme.in, B@Acme.in; a@acme.in\nme@mine.in nope x@gmail.com <c@firm.co>", "me@mine.in");
  assert.deepEqual(p.emails, ["a@acme.in", "b@acme.in", "c@firm.co"]);
  assert.deepEqual(p.skipped.map((s) => s.text), ["me@mine.in", "nope", "x@gmail.com"]);
  assert.deepEqual(parseInviteEmails(42, "x@y.in"), { emails: [], skipped: [] });
  assert.deepEqual(parseInviteEmails(["a@acme.in", "b@acme.in"], "x@y.in").emails, ["a@acme.in", "b@acme.in"]);
});

test("the stored hash and the opt-out token depend on the secret and on the address, and cannot be forged for another one", () => {
  assert.equal(emailHash("A@Acme.in", "s"), emailHash("a@acme.in", "s"));
  assert.notEqual(emailHash("a@acme.in", "s"), emailHash("a@acme.in", "t"));
  const tok = optOutToken("a@acme.in", "s");
  assert.ok(optOutHashFromToken(emailHash("a@acme.in", "s"), tok, "s"));
  assert.equal(optOutHashFromToken(emailHash("b@acme.in", "s"), tok, "s"), false);
  assert.equal(optOutHashFromToken(emailHash("a@acme.in", "s"), tok, "other"), false);
});

test("the shared message names the sender and links to sign-up; WhatsApp carries it, LinkedIn only the link", () => {
  const link = inviteLink("https://www.bidcore.in", "ABCD2345");
  const text = inviteText({ name: "Asha", company: "Acme Builders", link, note: "Join us" });
  assert.match(text, /Asha of Acme Builders invites you to Bidcore Tender Connect/);
  assert.ok(text.includes(link) && text.includes('"Join us"'));
  const s = shareLinks(text, link);
  assert.ok(s.whatsapp.startsWith("https://wa.me/?text=") && decodeURIComponent(s.whatsapp.split("text=")[1]) === text);
  assert.equal(decodeURIComponent(s.linkedin.split("url=")[1]), link);
  assert.ok(s.email.startsWith("mailto:?subject="));
});
