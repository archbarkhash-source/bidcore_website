import assert from "node:assert/strict";
import { test } from "node:test";
import { adminShare, channelOf, parseAttribution, readAttribution, withSrc } from "../src/lib/acquisition-core";

const OWN = "www.bidcore.in";

test("the channel: a named source first, then a member's code, then the referring site", () => {
  const ch = (search: string, referrer = "") => channelOf(readAttribution(search, referrer, OWN));
  assert.equal(ch("?src=whatsapp&via=admin"), "whatsapp");
  assert.equal(ch("?utm_source=LinkedIn"), "linkedin");
  assert.equal(ch("?src=fb"), "facebook");
  assert.equal(ch("?ref=ABCD2345"), "member_invite");
  assert.equal(ch("?ref=ABCD2345&src=email"), "email"); // the link says which way it was shared
  assert.equal(ch("", "https://www.google.com/search?q=x"), "search");
  assert.equal(ch("", "https://www.linkedin.com/feed"), "linkedin");
  assert.equal(ch("", "https://some-blog.example/post"), "other_site");
  assert.equal(ch("", "https://www.bidcore.in/tenders"), "direct"); // our own pages are not a source
  assert.equal(ch("?src=<script>"), "direct");
  assert.equal(ch(""), "direct");
});

test("the cookie is read as untrusted input", () => {
  assert.deepEqual(parseAttribution('{"src":"WhatsApp","via":"admin","ref":"abcd2345","host":"x.com"}'), { src: "whatsapp", via: "admin", ref: "ABCD2345", host: "x.com" });
  assert.deepEqual(parseAttribution("not json"), { src: "", via: "", ref: "", host: "" });
  assert.equal(parseAttribution('{"src":"a'.repeat(1) + '"}').src, "a");
  assert.equal(parseAttribution('{"via":"root"}').via, "");
  assert.equal(parseAttribution(undefined).src, "");
});

test("admin share links carry a different channel each", () => {
  const s = adminShare("https://www.bidcore.in/", "/free-listing", "Create your free profile");
  assert.ok(decodeURIComponent(s.whatsapp).includes("https://www.bidcore.in/free-listing?src=whatsapp&via=admin"));
  assert.ok(decodeURIComponent(s.linkedin).includes("src=linkedin&via=admin"));
  assert.ok(decodeURIComponent(s.email).includes("src=email&via=admin"));
  assert.equal(s.link, "https://www.bidcore.in/free-listing?src=link&via=admin");
  assert.equal(withSrc("https://www.bidcore.in/sign-in?product=tender-connect", "whatsapp", "member"), "https://www.bidcore.in/sign-in?product=tender-connect&src=whatsapp&via=member");
});
