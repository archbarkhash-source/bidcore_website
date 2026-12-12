import assert from "node:assert/strict";
import test from "node:test";
import { appHostRoute as route, COMING_SOON_PATH, TENDER_CONNECT_URL } from "../src/lib/app-host";

const appHostRoute = (h: string | null, p: string, s = "", m = "GET") => route(h, p, s, m, true); // the web app open
const closedRoute = (h: string | null, p: string, s = "", m = "GET") => route(h, p, s, m, false);
import { clearSessionCookieHeaders, cookieDomainFor, readSessionUserId, sessionCookieOptionsFor, sharedCookieUpgrade } from "../src/lib/session";

const APP = "app.bidcore.in";
const WWW = "www.bidcore.in";

test("the app address: / goes to /tender-connect, which serves the workspace", () => {
  assert.deepEqual(appHostRoute(APP, "/"), { kind: "redirect", url: "https://app.bidcore.in/tender-connect", permanent: false });
  assert.deepEqual(appHostRoute(APP, "/tender-connect"), { kind: "rewrite", path: "/workspace" });
  assert.deepEqual(appHostRoute(APP, "/tender-connect/"), { kind: "rewrite", path: "/workspace" });
  assert.deepEqual(appHostRoute("APP.bidcore.in:443", "/tender-connect"), { kind: "rewrite", path: "/workspace" }); // case and port ignored
});

test("the app address: only the app's own pages under /tender-connect", () => {
  assert.deepEqual(appHostRoute(APP, "/tender-connect/invite/abc123"), { kind: "rewrite", path: "/invite/abc123" });
  assert.deepEqual(appHostRoute(APP, "/tender-connect/sign-in", "?next=%2Fworkspace"), { kind: "rewrite", path: "/sign-in" });
  assert.deepEqual(appHostRoute(APP, "/tender-connect/tenders"), { kind: "rewrite", path: "/not-found-on-app-address" }); // website pages never appear at a second address
  assert.deepEqual(appHostRoute(APP, "/tender-connect/admin"), { kind: "rewrite", path: "/not-found-on-app-address" });
  assert.deepEqual(appHostRoute(APP, "/tender-connect/api/session"), { kind: "rewrite", path: "/not-found-on-app-address" });
});

test("the app address: sign-in, invitations and the /api routes they call work unprefixed", () => {
  for (const p of ["/sign-in", "/login", "/invite/abc", "/invite-stop", "/send-tender-invite", "/add-company", "/api/invite/abc/code", "/api/signup/verify-otp", "/api/session"]) {
    assert.deepEqual(appHostRoute(APP, p, "", "POST"), { kind: "next" }, p);
  }
  assert.deepEqual(appHostRoute(APP, "/workspace/tenders/new"), { kind: "next" });
  assert.deepEqual(appHostRoute(APP, "/tender-connect/tenders/new"), { kind: "rewrite", path: "/workspace/tenders/new" });
  assert.deepEqual(appHostRoute(APP, "/api/workspace/tenders", "", "POST"), { kind: "next" });
  assert.deepEqual(appHostRoute(APP, "/workspace", "?x=1"), { kind: "redirect", url: "https://app.bidcore.in/tender-connect?x=1", permanent: false });
});

test("the app address: website pages go to www with the path and query kept", () => {
  assert.deepEqual(appHostRoute(APP, "/tenders/some-tender", "?src=x"), { kind: "redirect", url: "https://www.bidcore.in/tenders/some-tender?src=x", permanent: false });
  assert.deepEqual(appHostRoute(APP, "/contractors"), { kind: "redirect", url: "https://www.bidcore.in/contractors", permanent: false });
  assert.deepEqual(appHostRoute(APP, "/admin"), { kind: "redirect", url: "https://www.bidcore.in/admin", permanent: false });
});

test("www is untouched except the old /workspace address", () => {
  for (const p of ["/", "/tenders", "/contractors", "/sign-in", "/invite/abc", "/api/session", "/admin"]) assert.deepEqual(appHostRoute(WWW, p), { kind: "next" }, p);
  assert.deepEqual(appHostRoute(WWW, "/workspace"), { kind: "redirect", url: TENDER_CONNECT_URL, permanent: false });
  assert.deepEqual(appHostRoute(WWW, "/workspace", "", "POST"), { kind: "next" });
  assert.deepEqual(appHostRoute("localhost:3000", "/workspace", "", "GET"), { kind: "redirect", url: TENDER_CONNECT_URL, permanent: false });
});

test("invitation e-mails link to the app address", () => {
  assert.equal(TENDER_CONNECT_URL, "https://app.bidcore.in/tender-connect");
});

test("the sign-in cookie is shared across .bidcore.in only on bidcore.in addresses", () => {
  assert.equal(cookieDomainFor("www.bidcore.in"), ".bidcore.in");
  assert.equal(cookieDomainFor("app.bidcore.in:443"), ".bidcore.in");
  assert.equal(cookieDomainFor("bidcore.in"), ".bidcore.in");
  assert.equal(cookieDomainFor("localhost:3000"), undefined);
  assert.equal(cookieDomainFor("bidcore-website-abc.vercel.app"), undefined);
  assert.equal(cookieDomainFor("evilbidcore.in"), undefined);
  assert.equal((sessionCookieOptionsFor("www.bidcore.in") as { domain?: string }).domain, ".bidcore.in");
  assert.equal((sessionCookieOptionsFor("localhost") as { domain?: string }).domain, undefined);
  const lines = clearSessionCookieHeaders("www.bidcore.in");
  assert.equal(lines.length, 3);
  assert.ok(!/Domain=/.test(lines[0]) && /Domain=\.bidcore\.in/.test(lines[1]));
  assert.equal(clearSessionCookieHeaders("localhost").length, 1);
});

test("an earlier host-only sign-in is moved to the shared cookie once", () => {
  process.env.SESSION_SECRET = process.env.SESSION_SECRET || "test-secret";
  const lines = sharedCookieUpgrade("www.bidcore.in", "user1", false);
  assert.equal(lines.length, 3);
  assert.ok(/^bidcore_session=user1\./.test(lines[0]) && /Domain=\.bidcore\.in/.test(lines[0]));
  assert.equal(readSessionUserId(lines[0].split(";")[0].split("=")[1]), "user1"); // the new value is a valid sign-in
  assert.ok(/^bidcore_session=; .*Max-Age=0$/.test(lines[1]) && !/Domain=/.test(lines[1])); // the old host-only copy is removed
  assert.ok(/^bidcore_sd=1;/.test(lines[2]));
  assert.deepEqual(sharedCookieUpgrade("www.bidcore.in", "user1", true), []); // already moved
  assert.deepEqual(sharedCookieUpgrade("localhost:3000", "user1", false), []); // not a bidcore.in address
});

test("web app switched off: its addresses show Coming soon, the rest is unchanged", () => {
  const soon = { kind: "rewrite", path: COMING_SOON_PATH };
  assert.deepEqual(closedRoute("app.bidcore.in", "/"), soon);
  assert.deepEqual(closedRoute("app.bidcore.in", "/tender-connect"), soon);
  assert.deepEqual(closedRoute("app.bidcore.in", "/tender-connect/tenders/new"), soon);
  assert.deepEqual(closedRoute("app.bidcore.in", "/workspace"), soon);
  assert.deepEqual(closedRoute("www.bidcore.in", "/workspace"), soon);
  assert.deepEqual(closedRoute("www.bidcore.in", "/workspace/tenders/abc"), soon);
  assert.deepEqual(closedRoute("app.bidcore.in", "/tender-connect/invite/abc"), { kind: "rewrite", path: "/invite/abc" }); // invitation portal stays open
  assert.deepEqual(closedRoute("www.bidcore.in", "/products/tender-connect"), { kind: "next" });
});
