// The Tender Connect web app lives at https://app.bidcore.in/tender-connect. The same Next.js project serves it: src/proxy.ts uses appHostRoute() to decide, for a
// request to the app address, what is served there (the workspace, sign-in, invitation portal and their /api routes) and what goes back to www.bidcore.in.
// Pure functions only, so the client, the proxy and the tests can all import this file.

export const APP_HOST = (process.env.APP_HOST || "app.bidcore.in").toLowerCase();
export const WWW_URL = (process.env.SITE_URL || "https://www.bidcore.in").replace(/\/$/, "");
/** The address used in Tender Connect e-mail links (invitations). One setting, TENDER_CONNECT_URL, to change it. */
export const TENDER_CONNECT_URL = (process.env.TENDER_CONNECT_URL || `https://${APP_HOST}/tender-connect`).replace(/\/$/, "");

/** The web version of Tender Connect (workspace, web free trial) is switched off until it is finished: set WEB_APP_OPEN=1 on Vercel to open it. While off, its pages and API show "Coming soon". */
export const WEB_APP_OPEN = process.env.WEB_APP_OPEN === "1";
export const COMING_SOON_PATH = "/web-app-coming-soon";

/** First path segments the app address serves as they are (the pages redirect to /sign-in, /invite/..., and call /api/... directly). Everything else goes to www. */
export const APP_PAGES = ["workspace", "sign-in", "login", "invite", "invite-stop", "send-tender-invite", "add-company", "api"];
const PREFIX = "/tender-connect";

export type AppRoute =
  | { kind: "next" }
  | { kind: "redirect"; url: string; permanent: boolean }
  | { kind: "rewrite"; path: string };

function hostOnly(host: string | null | undefined): string {
  return (host ?? "").split(":")[0].toLowerCase();
}

/** Decides what to do with a request. `host` is the Host header, `pathname` and `search` ("" or "?a=b") are the request URL. */
export function appHostRoute(host: string | null | undefined, pathname: string, search = "", method = "GET", webOpen = WEB_APP_OPEN): AppRoute {
  const h = hostOnly(host);
  const first = pathname.split("/")[1] ?? "";

  // The web app is off: every address that would show it shows "Coming soon" instead (the invitation portal and sign-in stay as they are)
  if (!webOpen) {
    const isWorkspace = first === "workspace";
    if (h === APP_HOST && (pathname === "/" || pathname === PREFIX || pathname === `${PREFIX}/` || pathname.startsWith(`${PREFIX}/tenders/`))) return { kind: "rewrite", path: COMING_SOON_PATH };
    if (isWorkspace && method === "GET") return { kind: "rewrite", path: COMING_SOON_PATH };
  }

  if (h !== APP_HOST) {
    // www: the old web workspace address moves to the app address (the sign-in cookie is shared across .bidcore.in)
    if (method === "GET" && (pathname === "/workspace" || pathname === "/workspace/")) return { kind: "redirect", url: TENDER_CONNECT_URL + search, permanent: false };
    return { kind: "next" };
  }

  if (pathname === "/") return { kind: "redirect", url: `https://${APP_HOST}${PREFIX}`, permanent: false };

  if (pathname === PREFIX || pathname === `${PREFIX}/`) return { kind: "rewrite", path: "/workspace" };
  if (pathname.startsWith(`${PREFIX}/`)) {
    const rest = pathname.slice(PREFIX.length); // "/invite/abc"
    const restFirst = rest.split("/")[1] ?? "";
    // only the app's own pages under the prefix; anything else is a 404 (the website's pages must not appear at a second address)
    if (restFirst === "tenders" && rest.split("/").filter(Boolean).length >= 2) return { kind: "rewrite", path: `/workspace${rest}` }; // /tender-connect/tenders/new = the web workspace's tender pages
    return APP_PAGES.includes(restFirst) && restFirst !== "api" ? { kind: "rewrite", path: rest } : { kind: "rewrite", path: "/not-found-on-app-address" };
  }

  if ((pathname === "/workspace" || pathname === "/workspace/") && method === "GET") return { kind: "redirect", url: `https://${APP_HOST}${PREFIX}${search}`, permanent: false };
  if (APP_PAGES.includes(first)) return { kind: "next" };

  // the website: same content, one address (www)
  return { kind: "redirect", url: `${WWW_URL}${pathname}${search}`, permanent: false };
}

export function isAppHost(host: string | null | undefined): boolean {
  return hostOnly(host) === APP_HOST;
}
