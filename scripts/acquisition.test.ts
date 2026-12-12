import assert from "node:assert/strict";
import { test } from "node:test";
import { NO_ATTRIBUTION, adminShare, shareMessage, shareSignOff, waNumber, channelOf, describeClient, mergeAttribution, parseAttribution, readAttribution, signupPage, withSrc } from "../src/lib/acquisition-core";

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
  assert.ok(s.linkedinMessage.includes("src=linkedin&via=admin"));
  assert.ok(decodeURIComponent(s.email).includes("src=email&via=admin"));
  assert.equal(s.link, "https://www.bidcore.in/free-listing?src=link&via=admin");
  assert.equal(withSrc("https://www.bidcore.in/sign-in?product=tender-connect", "whatsapp", "member"), "https://www.bidcore.in/sign-in?product=tender-connect&src=whatsapp&via=member");
});

test("share messages are written for the person and the channel", () => {
  const who = { name: "Rahul Sharma", company: "Space Arc Engineering", sender: "Barkha" };
  const wa = shareMessage("whatsapp", "/free-listing", who).body;
  const li = shareMessage("linkedin", "/free-listing", who).body;
  const em = shareMessage("email", "/free-listing", who);
  assert.ok(wa.startsWith("Hi Rahul,") && wa.includes("Space Arc Engineering"));
  assert.ok(li.startsWith("Hi Rahul,") && li.includes("Space Arc Engineering"));
  assert.ok(em.subject.includes("Space Arc Engineering"));
  assert.ok(wa.length < li.length && li.length < em.body.length, "WhatsApp is the shortest, e-mail the fullest");
  // blank name and company still read well
  const blank = shareMessage("whatsapp", "/free-listing").body;
  assert.ok(blank.startsWith("Hi,") && blank.includes("your company"));
  assert.ok(shareSignOff(who).includes("Barkha") && shareSignOff().includes("The Bidcore team"));
  // every page has its own wording
  assert.notEqual(shareMessage("email", "/add-company", who).body, em.body);
  assert.ok(shareMessage("email", "/sign-in?product=tender-connect", who).body.includes("Tender Connect"));
});

test("share links: a WhatsApp number and an e-mail address address the message", () => {
  assert.equal(waNumber("98765 43210"), "919876543210");
  assert.equal(waNumber("+91 98765-43210"), "919876543210");
  assert.equal(waNumber("098765 43210"), "919876543210");
  assert.equal(waNumber("12345"), "");
  const s = adminShare("https://www.bidcore.in", "/free-listing", { whatsapp: "Hi A", linkedin: "Hi B", email: "Hi C" }, { phone: "98765 43210", email: "a@b.co", subject: "Subject here", signOff: "Regards,\nBidcore" });
  assert.ok(s.whatsapp.startsWith("https://wa.me/919876543210?text="));
  assert.ok(decodeURIComponent(s.whatsapp).includes("Hi A\nhttps://www.bidcore.in/free-listing?src=whatsapp&via=admin"));
  assert.ok(s.linkedinMessage.startsWith("Hi B\n") && s.linkedinMessage.includes("src=linkedin&via=admin"));
  assert.ok(s.email.startsWith("mailto:a@b.co?subject=Subject%20here"));
  assert.ok(decodeURIComponent(s.email).includes("src=email&via=admin") && decodeURIComponent(s.email).endsWith("Regards,\nBidcore"));
  // no number and a bad e-mail address: the apps ask whom to send it to
  const t = adminShare("https://www.bidcore.in", "/free-listing", "x", { phone: "1", email: "not an email" });
  assert.ok(t.whatsapp.startsWith("https://wa.me/?text=") && t.email.startsWith("mailto:?subject="));
});
