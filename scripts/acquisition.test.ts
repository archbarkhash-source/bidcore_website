import assert from "node:assert/strict";
import { test } from "node:test";
import { NO_ATTRIBUTION, SHARE_COMMENT, SHARE_GROUPS, SHARE_TARGETS, adminShare, sharePost, shareMessage, shareSignOff, waNumber, channelOf, describeClient, mergeAttribution, parseAttribution, readAttribution, signupPage, withSrc } from "../src/lib/acquisition-core";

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

const words = (t: string) => t.trim().split(/\s+/).length;

test("share messages are a plain outreach note for each channel, with no name or company", () => {
  const wa = shareMessage("whatsapp", "/free-listing").body;
  const li = shareMessage("linkedin", "/free-listing").body;
  const em = shareMessage("email", "/free-listing");
  for (const m of [wa, li, em.body]) {
    assert.ok(m.startsWith("Hi,\n"), "a plain Hi");
    assert.ok(m.includes("connecting contractors"));
  }
  assert.ok(wa.length < li.length, "WhatsApp is the shortest");
  assert.ok(li.includes("reply with your details") && li.includes("get found in our directory"));
  assert.ok(!em.subject.includes("your company"), "the subject needs no company name");
  assert.ok(shareSignOff().includes("The Bidcore team"));
  // every other page has its own wording
  assert.ok(shareMessage("email", "/sign-in?product=tender-connect").body.includes("Tender Connect"));
  assert.notEqual(shareMessage("email", "/contractors").body, em.body);
});

test("every message can be read in about 20 seconds", () => {
  for (const t of SHARE_TARGETS) {
    assert.ok(words(shareMessage("whatsapp", t.value).body) <= 60, `${t.value} WhatsApp`);
    assert.ok(words(shareMessage("linkedin", t.value).body) <= 80, `${t.value} LinkedIn`);
    assert.ok(words(shareMessage("email", t.value).body) <= 80, `${t.value} e-mail`);
    assert.ok(words(sharePost(t.value)) <= 40, `${t.value} post`);
  }
  assert.ok(words(SHARE_COMMENT) <= 30, "the comment is one short line");
});

test("suppliers, architects and engineers, and builders each get their own outreach", () => {
  const cases: [string, string[]][] = [
    ["/add-company?for=suppliers", ["supplier", "products", "enquiries"]],
    ["/add-company?for=architects", ["architects, engineers and consultants", "projects"]],
    ["/add-company?for=builders", ["builders", "subcontractors and suppliers", "Tender Connect"]],
  ];
  const seen = new Set<string>();
  for (const [target, must] of cases) {
    const li = shareMessage("linkedin", target).body;
    assert.ok(li.startsWith("Hi,\n"));
    for (const m of must) assert.ok(li.includes(m), `${target} says "${m}"`);
    assert.ok(!li.includes("tender invitations"), "no promise the site does not make for this reader");
    assert.ok(sharePost(target).length > 0 && !seen.has(sharePost(target)));
    seen.add(sharePost(target));
    assert.ok(SHARE_TARGETS.some((x) => x.value === target));
  }
});

test("one line to comment under someone else's post carries the tagged link", () => {
  assert.ok(!SHARE_COMMENT.includes("\n"));
  const s = adminShare("https://www.bidcore.in", "/free-listing", "x", { comment: SHARE_COMMENT });
  assert.ok(!s.commentText.includes("\n"), "a single line");
  assert.ok(s.commentText.startsWith(SHARE_COMMENT) && s.commentText.endsWith("/free-listing?src=linkedin&via=admin"));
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

test("a LinkedIn post: the share page carries the tagged link, the quick line is copied", () => {
  const post = sharePost("/free-listing");
  assert.ok(post.length < 300 && post.includes("free company profile") && post.includes("#construction"));
  assert.notEqual(sharePost("/contractors"), post);
  const s = adminShare("https://www.bidcore.in", "/free-listing", "x", { post });
  assert.ok(s.linkedinPost.startsWith("https://www.linkedin.com/sharing/share-offsite/?url="));
  assert.ok(decodeURIComponent(s.linkedinPost).includes("/free-listing?src=linkedin&via=admin"));
  assert.ok(s.postText.startsWith(post) && s.postText.endsWith("src=linkedin&via=admin"));
});

test("outreach for developers, EPC and general contractors is about finding subcontractors and comparing bids", () => {
  const t = "/products/tender-connect";
  for (const ch of ["whatsapp", "linkedin", "email"] as const) {
    const m = shareMessage(ch, t).body;
    assert.ok(m.startsWith("Hi,\n") && m.includes("subcontractors") && m.includes("Tender Connect") && m.includes("Bidcore directory across India"), ch);
  }
  const li = shareMessage("linkedin", t).body;
  assert.ok(li.includes("trade and specialization") && li.includes("compare bids") && li.includes("own network"));
  assert.ok(!li.includes("free company profile"), "not the listing pitch");
  assert.ok(sharePost(t).includes("Tender Connect") && sharePost(t) !== sharePost("/free-listing"));
  assert.ok(shareMessage("email", t).subject.includes("subcontractors"));
});

test("outreach categories: every kind of reader is in a group, and each group's pages are shareable", () => {
  assert.ok(SHARE_GROUPS.length >= 3);
  const values: string[] = SHARE_GROUPS.flatMap((g) => g.targets.map((t) => t.value));
  assert.equal(new Set(values).size, values.length, "no page twice");
  assert.deepEqual(values, SHARE_TARGETS.map((t) => t.value));
  for (const g of SHARE_GROUPS) assert.ok(g.group && g.targets.length > 0);
  for (const v of ["/free-listing", "/add-company?for=builders", "/add-company?for=architects", "/add-company?for=suppliers", "/products/tender-connect"]) assert.ok(values.includes(v), v);
});
