import assert from "node:assert/strict";
import { test } from "node:test";
import { NO_ATTRIBUTION, adminShare, channelOf, describeClient, mergeAttribution, parseAttribution, readAttribution, signupPage, withSrc } from "../src/lib/acquisition-core";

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
  const p = parseAttribution('{"src":"WhatsApp","via":"admin","ref":"abcd2345","host":"x.com","campaign":"Diwali 26!","landing":"/free-listing","at":"2026-12-12T05:00:00Z"}');
  assert.deepEqual(p, { src: "whatsapp", via: "admin", ref: "ABCD2345", host: "x.com", medium: "", campaign: "diwali26", content: "", landing: "/free-listing", at: "2026-12-12T05:00:00.000Z" });
  assert.deepEqual(parseAttribution("not json"), NO_ATTRIBUTION);
  assert.equal(parseAttribution('{"via":"root"}').via, "");
  assert.equal(parseAttribution('{"landing":"http://evil.example/x","at":"yesterday"}').landing, "");
  assert.equal(parseAttribution('{"landing":"http://evil.example/x","at":"yesterday"}').at, "");
  assert.equal(parseAttribution(undefined).src, "");
});

test("the first visit is kept; a later link that names its source replaces only the source", () => {
  const first = readAttribution("", "https://www.google.com/", OWN, "/free-listing", new Date("2026-12-10T05:00:00Z"));
  assert.equal(first.landing, "/free-listing");
  const plain = readAttribution("", "", OWN, "/tenders", new Date("2026-12-11T05:00:00Z"));
  assert.equal(mergeAttribution(first, plain), first); // nothing named: keep the first visit
  const tagged = readAttribution("?src=whatsapp&utm_campaign=Diwali&via=admin", "", OWN, "/add-company", new Date("2026-12-12T05:00:00Z"));
  const m = mergeAttribution(first, tagged);
  assert.deepEqual([m.src, m.campaign, m.landing, m.host, m.at], ["whatsapp", "diwali", "/free-listing", "google.com", first.at]);
  assert.equal(mergeAttribution(NO_ATTRIBUTION, plain), plain);
});

test("device, browser and system come from the User-Agent; the sign-up page keeps only path, product and intent", () => {
  assert.deepEqual(describeClient("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"), { device: "mobile", browser: "Safari", os: "iOS" });
  assert.deepEqual(describeClient("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 Edg/120.0"), { device: "desktop", browser: "Edge", os: "Windows" });
  assert.deepEqual(describeClient("Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 Chrome/120.0 Safari/537.36"), { device: "tablet", browser: "Chrome", os: "Android" });
  assert.deepEqual(describeClient(null), { device: "other", browser: "Unknown", os: "Unknown" });
  assert.equal(signupPage("https://www.bidcore.in/sign-in?product=tender-connect&intent=publish&email=a@b.in&ref=ABCD2345"), "/sign-in?product=tender-connect&intent=publish");
  assert.equal(signupPage("https://www.bidcore.in/add-company"), "/add-company");
  assert.equal(signupPage("nonsense"), "");
});

test("admin share links carry a different channel each", () => {
  const s = adminShare("https://www.bidcore.in/", "/free-listing", "Create your free profile");
  assert.ok(decodeURIComponent(s.whatsapp).includes("https://www.bidcore.in/free-listing?src=whatsapp&via=admin"));
  assert.ok(decodeURIComponent(s.linkedin).includes("src=linkedin&via=admin"));
  assert.ok(decodeURIComponent(s.email).includes("src=email&via=admin"));
  assert.equal(s.link, "https://www.bidcore.in/free-listing?src=link&via=admin");
  assert.equal(withSrc("https://www.bidcore.in/sign-in?product=tender-connect", "whatsapp", "member"), "https://www.bidcore.in/sign-in?product=tender-connect&src=whatsapp&via=member");
});
