import { createSign } from "node:crypto";

// Google Search Console, read only, for the admin SEO page. A Google "service account" (free, no billing) is added to the Search Console property as a user; this code signs a short-lived
// token with its private key and asks the Search Console API for the clicks and impressions of the last four weeks. Nothing is sent to Google except that request, and nothing is
// written to Search Console. Pure and injectable (the fetch function), so it is tested without Google.

export const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
export const DEFAULT_TOKEN_URL = "https://oauth2.googleapis.com/token";
export const DEFAULT_API_URL = "https://www.googleapis.com/webmasters/v3";

export interface ServiceAccount { email: string; key: string }
export interface Totals { clicks: number; impressions: number; ctr: number; position: number }
export interface Row { name: string; clicks: number; impressions: number; ctr: number; position: number }
export interface Summary { site: string; from: string; to: string; all: Totals; directory: Totals; pages: Row[]; queries: Row[] }

/** The service account from the environment value: the JSON file Google gives out, pasted whole (or base64 of it). Null when it is missing or not usable. */
export function parseServiceAccount(raw: string | undefined | null): ServiceAccount | null {
  const text = (raw ?? "").trim();
  if (!text) return null;
  const decoded = text.startsWith("{") ? text : (() => { try { return Buffer.from(text, "base64").toString("utf8"); } catch { return ""; } })();
  try {
    const j = JSON.parse(decoded) as { client_email?: unknown; private_key?: unknown };
    if (typeof j.client_email !== "string" || typeof j.private_key !== "string" || !j.private_key.includes("PRIVATE KEY")) return null;
    return { email: j.client_email, key: j.private_key.replace(/\\n/g, "\n") };
  } catch {
    return null;
  }
}

const b64 = (v: string | Buffer) => Buffer.from(v).toString("base64url");

/** A signed one-hour request for an access token (RS256). */
export function signedAssertion(acct: ServiceAccount, nowSeconds: number, tokenUrl = DEFAULT_TOKEN_URL): string {
  const head = b64(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64(JSON.stringify({ iss: acct.email, scope: SCOPE, aud: tokenUrl, iat: nowSeconds, exp: nowSeconds + 3600 }));
  const signer = createSign("RSA-SHA256");
  signer.update(`${head}.${claim}`);
  return `${head}.${claim}.${signer.sign(acct.key).toString("base64url")}`;
}

type Fetch = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown>; text(): Promise<string> }>;

export async function accessToken(acct: ServiceAccount, doFetch: Fetch, nowSeconds: number, tokenUrl = DEFAULT_TOKEN_URL): Promise<{ token: string; expires: number }> {
  const body = new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: signedAssertion(acct, nowSeconds, tokenUrl) }).toString();
  const r = await doFetch(tokenUrl, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
  if (!r.ok) throw new Error(`Google did not accept the service account (${r.status}). Check the key and that it has not been disabled.`);
  const j = (await r.json()) as { access_token?: string; expires_in?: number };
  if (!j.access_token) throw new Error("Google sent no access token.");
  return { token: j.access_token, expires: nowSeconds + (j.expires_in ?? 3000) };
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const totalsOf = (row: Record<string, unknown> | undefined): Totals => ({ clicks: num(row?.clicks), impressions: num(row?.impressions), ctr: num(row?.ctr), position: num(row?.position) });

interface QueryArgs { site: string; token: string; start: string; end: string; dimensions?: string[]; limit?: number; pageContains?: string; apiUrl?: string; doFetch: Fetch }
async function query(a: QueryArgs): Promise<Record<string, unknown>[]> {
  const body: Record<string, unknown> = { startDate: a.start, endDate: a.end, rowLimit: a.limit ?? 25 };
  if (a.dimensions?.length) body.dimensions = a.dimensions;
  if (a.pageContains) body.dimensionFilterGroups = [{ filters: [{ dimension: "page", operator: "contains", expression: a.pageContains }] }];
  const r = await a.doFetch(`${a.apiUrl ?? DEFAULT_API_URL}/sites/${encodeURIComponent(a.site)}/searchAnalytics/query`, { method: "POST", headers: { Authorization: `Bearer ${a.token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (r.status === 403) throw new Error("Search Console refused the request (403): add the service account's e-mail as a user of the property (Settings, Users and permissions) and check the property name.");
  if (!r.ok) throw new Error(`Search Console answered ${r.status}.`);
  const j = (await r.json()) as { rows?: Record<string, unknown>[] };
  return j.rows ?? [];
}

/** The last `days` days (Search Console data runs about two days behind): all pages, the directory pages (/contractors/), and the best pages and queries of the directory. */
export async function summary(opts: { site: string; token: string; days?: number; today?: Date; apiUrl?: string; doFetch: Fetch }): Promise<Summary> {
  const days = opts.days ?? 28;
  const end = new Date((opts.today ?? new Date()).getTime() - 2 * 86400000);
  const start = new Date(end.getTime() - (days - 1) * 86400000);
  const common = { site: opts.site, token: opts.token, start: iso(start), end: iso(end), apiUrl: opts.apiUrl, doFetch: opts.doFetch };
  const [all, dir, pages, queries] = await Promise.all([
    query({ ...common }),
    query({ ...common, pageContains: "/contractors/" }),
    query({ ...common, dimensions: ["page"], pageContains: "/contractors/", limit: 25 }),
    query({ ...common, dimensions: ["query"], pageContains: "/contractors/", limit: 25 }),
  ]);
  const named = (rows: Record<string, unknown>[]): Row[] => rows.map((r) => ({ name: String((r.keys as string[] | undefined)?.[0] ?? ""), ...totalsOf(r) })).filter((r) => r.name);
  return { site: opts.site, from: common.start, to: common.end, all: totalsOf(all[0]), directory: totalsOf(dir[0]), pages: named(pages), queries: named(queries) };
}
