import test from "node:test";
import assert from "node:assert/strict";
import { createVerify, generateKeyPairSync } from "node:crypto";
import { SCOPE, accessToken, parseServiceAccount, signedAssertion, summary } from "../src/lib/search-console-core";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const json = JSON.stringify({ type: "service_account", client_email: "seo@project.iam.gserviceaccount.com", private_key: privateKey });

test("the service account is read from the key file, pasted whole or as base64, and nothing else passes", () => {
  assert.equal(parseServiceAccount(json)?.email, "seo@project.iam.gserviceaccount.com");
  assert.equal(parseServiceAccount(Buffer.from(json).toString("base64"))?.email, "seo@project.iam.gserviceaccount.com");
  // a key whose line breaks arrived as the two characters \n (how some hosts store multi-line values)
  const flat = JSON.stringify({ client_email: "a@b.c", private_key: privateKey.replace(/\n/g, "\\n") });
  assert.ok(parseServiceAccount(flat)?.key.includes("\n"));
  for (const bad of [undefined, null, "", "   ", "not json", "{}", JSON.stringify({ client_email: "a@b.c" }), JSON.stringify({ client_email: "a@b.c", private_key: "secret" }), JSON.stringify({ client_email: 1, private_key: privateKey })]) assert.equal(parseServiceAccount(bad as string), null);
});

test("the token request is a correctly signed, read-only, one-hour assertion", () => {
  const acct = parseServiceAccount(json)!;
  const jwt = signedAssertion(acct, 1_800_000_000);
  const [h, c, s] = jwt.split(".");
  assert.deepEqual(JSON.parse(Buffer.from(h, "base64url").toString()), { alg: "RS256", typ: "JWT" });
  const claim = JSON.parse(Buffer.from(c, "base64url").toString());
  assert.equal(claim.iss, acct.email);
  assert.equal(claim.scope, SCOPE);
  assert.ok(SCOPE.endsWith("webmasters.readonly")); // never a scope that can change Search Console
  assert.equal(claim.exp - claim.iat, 3600);
  const v = createVerify("RSA-SHA256");
  v.update(`${h}.${c}`);
  assert.ok(v.verify(publicKey, Buffer.from(s, "base64url")));
});

type Call = { url: string; body: string; auth?: string };
const fake = (calls: Call[], answers: (url: string, body: Record<string, unknown>) => { status?: number; json?: unknown }) => async (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => {
  calls.push({ url, body: init?.body ?? "", auth: init?.headers?.Authorization });
  const a = answers(url, init?.body && init.body.startsWith("{") ? JSON.parse(init.body) : {});
  const status = a.status ?? 200;
  return { ok: status < 300, status, json: async () => a.json, text: async () => JSON.stringify(a.json ?? "") };
};

test("the numbers of the directory pages are asked for and read back", async () => {
  const calls: Call[] = [];
  const doFetch = fake(calls, (url, body) => {
    if (url.includes("oauth")) return { json: { access_token: "tok", expires_in: 3599 } };
    const filtered = Boolean(body.dimensionFilterGroups);
    const dim = (body.dimensions as string[] | undefined)?.[0];
    if (dim === "page") return { json: { rows: [{ keys: ["https://www.bidcore.in/contractors/tamil-nadu"], clicks: 5, impressions: 100, ctr: 0.05, position: 7.2 }] } };
    if (dim === "query") return { json: { rows: [{ keys: ["civil contractors in chennai"], clicks: 2, impressions: 40, ctr: 0.05, position: 9 }] } };
    return { json: { rows: [filtered ? { clicks: 12, impressions: 300, ctr: 0.04, position: 11 } : { clicks: 90, impressions: 4000, ctr: 0.0225, position: 15.5 }] } };
  });
  const acct = parseServiceAccount(json)!;
  const t = await accessToken(acct, doFetch, 1_800_000_000);
  assert.equal(t.token, "tok");
  assert.equal(t.expires, 1_800_000_000 + 3599);
  const s = await summary({ site: "https://www.bidcore.in/", token: t.token, today: new Date("2026-12-19T10:00:00Z"), doFetch });
  assert.equal(s.to, "2026-12-17"); // two days behind
  assert.equal(s.from, "2026-11-20"); // 28 days
  assert.deepEqual(s.directory, { clicks: 12, impressions: 300, ctr: 0.04, position: 11 });
  assert.equal(s.all.impressions, 4000);
  assert.equal(s.pages[0].name, "https://www.bidcore.in/contractors/tamil-nadu");
  assert.equal(s.queries[0].name, "civil contractors in chennai");
  const queries = calls.filter((c) => c.url.includes("searchAnalytics"));
  assert.equal(queries.length, 4);
  for (const q of queries) {
    assert.equal(q.auth, "Bearer tok");
    assert.ok(q.url.includes(encodeURIComponent("https://www.bidcore.in/")));
  }
});

test("a refusal says what to check, and no key is ever in the message", async () => {
  const acct = parseServiceAccount(json)!;
  await assert.rejects(accessToken(acct, fake([], () => ({ status: 400, json: { error: "invalid_grant" } })), 1), (e: Error) => /did not accept/.test(e.message) && !e.message.includes("PRIVATE KEY"));
  const refuse = fake([], () => ({ status: 403, json: {} }));
  await assert.rejects(summary({ site: "sc-domain:bidcore.in", token: "t", doFetch: refuse }), (e: Error) => /add the service account/.test(e.message));
  // an empty property gives zeros, not a crash
  const empty = await summary({ site: "x", token: "t", doFetch: fake([], () => ({ json: {} })) });
  assert.deepEqual(empty.all, { clicks: 0, impressions: 0, ctr: 0, position: 0 });
  assert.deepEqual(empty.pages, []);
});
