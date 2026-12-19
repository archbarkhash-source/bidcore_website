import "server-only";
import { DEFAULT_API_URL, DEFAULT_TOKEN_URL, accessToken, parseServiceAccount, summary, type Summary } from "@/lib/search-console-core";

// The admin SEO page's Search Console numbers. Off until GSC_SERVICE_ACCOUNT and GSC_SITE_URL are set in the environment (docs/search-console-setup.md); the Search Console API is free.
// GSC_TOKEN_URL and GSC_API_URL only exist so the connection can be tried against a stand-in server; leave them unset.

export type SearchConsoleState = { status: "off" } | { status: "error"; message: string } | { status: "ok"; data: Summary };

let cache: { at: number; state: SearchConsoleState } | null = null;
let token: { value: string; expires: number } | null = null;
const TTL = 60 * 60 * 1000;

export const searchConsoleConfigured = () => Boolean(process.env.GSC_SERVICE_ACCOUNT?.trim() && process.env.GSC_SITE_URL?.trim());

export async function searchConsoleState(force = false): Promise<SearchConsoleState> {
  if (!searchConsoleConfigured()) return { status: "off" };
  if (!force && cache && Date.now() - cache.at < TTL) return cache.state;
  const acct = parseServiceAccount(process.env.GSC_SERVICE_ACCOUNT);
  let state: SearchConsoleState;
  if (!acct) {
    state = { status: "error", message: "GSC_SERVICE_ACCOUNT is not the JSON key file of a service account." };
  } else {
    try {
      const now = Math.floor(Date.now() / 1000);
      if (!token || token.expires - 120 < now) {
        const t = await accessToken(acct, fetch, now, process.env.GSC_TOKEN_URL || DEFAULT_TOKEN_URL);
        token = { value: t.token, expires: t.expires };
      }
      const data = await summary({ site: process.env.GSC_SITE_URL!.trim(), token: token.value, apiUrl: process.env.GSC_API_URL || DEFAULT_API_URL, doFetch: fetch });
      state = { status: "ok", data };
    } catch (e) {
      token = null;
      state = { status: "error", message: e instanceof Error ? e.message.slice(0, 300) : "Search Console could not be read." };
    }
  }
  cache = { at: Date.now(), state };
  return state;
}
