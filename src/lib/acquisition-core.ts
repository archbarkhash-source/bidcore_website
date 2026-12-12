// Acquisition: how a person reached Bidcore (the channel), and the links the admin shares. Pure rules, no database, no browser.
// A link carries ?src=<channel> (and &via=admin|member, &ref=<member's invite code>); the site remembers the first such visit in a cookie and, when the person signs up,
// the channel is stored with the new member (acquisition.ts).
export const CHANNELS = ["whatsapp", "linkedin", "email", "facebook", "twitter", "sms", "link", "member_invite", "search", "other_site", "direct"] as const;
export type Channel = (typeof CHANNELS)[number];
export const CHANNEL_LABELS: Record<Channel, string> = {
  whatsapp: "WhatsApp",
  linkedin: "LinkedIn",
  email: "E-mail",
  facebook: "Facebook / Instagram",
  twitter: "X (Twitter)",
  sms: "SMS",
  link: "Shared link",
  member_invite: "Member invitation",
  search: "Search engine",
  other_site: "Another website",
  direct: "Direct / not known",
};

const ALIASES: Record<string, Channel> = {
  whatsapp: "whatsapp", wa: "whatsapp", "l.wa.me": "whatsapp", "wa.me": "whatsapp",
  linkedin: "linkedin", li: "linkedin", "lnkd.in": "linkedin",
  email: "email", mail: "email", newsletter: "email",
  facebook: "facebook", fb: "facebook", instagram: "facebook", ig: "facebook",
  twitter: "twitter", x: "twitter", "t.co": "twitter",
  sms: "sms",
  link: "link", copy: "link", share: "link",
};

export const ATTRIBUTION_COOKIE = "bc_attr";

export interface Attribution {
  src: string; // channel asked for in the link ("" = none)
  via: "admin" | "member" | ""; // who shared it
  ref: string; // a member's invite code
  host: string; // the site the visitor came from (referrer host), "" = none
  medium: string; // utm_medium of the link (cpc, social, email...)
  campaign: string; // utm_campaign
  content: string; // utm_content: which ad or post
  landing: string; // the first page of the site the visitor opened (path only)
  at: string; // when that first visit was (ISO time), "" = not known
}
export const NO_ATTRIBUTION: Attribution = { src: "", via: "", ref: "", host: "", medium: "", campaign: "", content: "", landing: "", at: "" };

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, max) : "");
const cleanPath = (v: unknown) => (typeof v === "string" && /^\/[A-Za-z0-9/_.\-~%]{0,99}$/.test(v) ? v : v === "/" ? "/" : "");
const cleanRef = (v: unknown) => (typeof v === "string" ? v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) : "");
const cleanTime = (v: unknown) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : "");

/** What the address of a landing page and the page the visitor came from say about how they arrived. `pathname` is the page being opened; `now` its time. */
export function readAttribution(search: string, referrer: string, ownHost: string, pathname = "", now: Date = new Date()): Attribution {
  const p = new URLSearchParams(search);
  const via = clean(p.get("via"), 10);
  let host = "";
  try {
    host = referrer ? new URL(referrer).hostname.replace(/^www\./, "").toLowerCase() : "";
  } catch {
    host = "";
  }
  const own = ownHost.replace(/^www\./, "");
  if (host && (host === own || host.endsWith(`.${own}`))) host = "";
  return {
    src: clean(p.get("src") ?? p.get("utm_source"), 30),
    via: via === "admin" || via === "member" ? via : "",
    ref: cleanRef(p.get("ref")),
    host: host.replace(/[^a-z0-9.-]/g, "").slice(0, 80),
    medium: clean(p.get("utm_medium"), 30),
    campaign: clean(p.get("utm_campaign"), 40),
    content: clean(p.get("utm_content"), 40),
    landing: cleanPath(pathname),
    at: now.toISOString(),
  };
}

/** Whether a visit names how it came (a source, an invite code, a campaign or a referring site). */
export const hasSignal = (a: Attribution) => !!(a.src || a.ref || a.host || a.campaign);
const explicit = (a: Attribution) => !!(a.src || a.ref || a.campaign);

/** The first visit is remembered (its page and time); a later link that names its source replaces the source, never the first page or time. */
export function mergeAttribution(existing: Attribution, fresh: Attribution): Attribution {
  if (!existing.at) return fresh;
  if (!explicit(fresh)) return existing;
  return { ...fresh, host: fresh.host || existing.host, landing: existing.landing || fresh.landing, at: existing.at };
}

/** The cookie value is JSON the visitor's browser sent back, so it is read as untrusted. */
export function parseAttribution(raw: string | undefined | null): Attribution {
  if (!raw) return NO_ATTRIBUTION;
  try {
    const j = JSON.parse(raw) as Record<string, unknown>;
    return {
      src: clean(j.src, 30),
      via: j.via === "admin" || j.via === "member" ? j.via : "",
      ref: cleanRef(j.ref),
      host: clean(j.host, 80),
      medium: clean(j.medium, 30),
      campaign: clean(j.campaign, 40),
      content: clean(j.content, 40),
      landing: cleanPath(j.landing),
      at: cleanTime(j.at),
    };
  } catch {
    return NO_ATTRIBUTION;
  }
}

export interface Client {
  device: "mobile" | "tablet" | "desktop" | "other";
  browser: string;
  os: string;
}

/** Device, browser and system from the User-Agent text; the text itself is never stored. */
export function describeClient(ua: string | null | undefined): Client {
  const u = (ua ?? "").slice(0, 400);
  if (!u) return { device: "other", browser: "Unknown", os: "Unknown" };
  const device = /iPad|Tablet|PlayBook|Silk/i.test(u) || (/Android/i.test(u) && !/Mobile/i.test(u)) ? "tablet" : /Mobi|iPhone|iPod|Android/i.test(u) ? "mobile" : /bot|crawl|spider/i.test(u) ? "other" : "desktop";
  const browser = /SamsungBrowser/i.test(u) ? "Samsung Internet" : /Edg\//i.test(u) ? "Edge" : /OPR\/|Opera/i.test(u) ? "Opera" : /Firefox|FxiOS/i.test(u) ? "Firefox" : /Chrome|CriOS/i.test(u) ? "Chrome" : /Safari/i.test(u) ? "Safari" : "Other";
  const os = /Android/i.test(u) ? "Android" : /iPhone|iPad|iPod/i.test(u) ? "iOS" : /Windows/i.test(u) ? "Windows" : /Mac OS X|Macintosh/i.test(u) ? "macOS" : /CrOS/i.test(u) ? "ChromeOS" : /Linux/i.test(u) ? "Linux" : "Other";
  return { device, browser, os };
}

/** The sign-up page the person finished on, from the Referer of the sign-up request: its path and the product / intent only, never anything else in the address. */
export function signupPage(referer: string | null | undefined): string {
  try {
    const u = new URL(referer ?? "");
    const keep = ["product", "intent"].flatMap((k) => (u.searchParams.get(k) ? [`${k}=${clean(u.searchParams.get(k), 20)}`] : []));
    return `${cleanPath(u.pathname) || "/"}${keep.length ? `?${keep.join("&")}` : ""}`;
  } catch {
    return "";
  }
}

const SEARCH_HOSTS = /(^|\.)(google|bing|duckduckgo|yahoo|ecosia|baidu|yandex)\./;
const SOCIAL: [RegExp, Channel][] = [
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "linkedin"],
  [/(^|\.)(facebook\.com|fb\.com|instagram\.com|l\.instagram\.com|lm\.facebook\.com)$/, "facebook"],
  [/(^|\.)(twitter\.com|x\.com|t\.co)$/, "twitter"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "whatsapp"],
];

/** The one channel a visit counts under: a named source first, then a member's invite code, then the referring site. */
export function channelOf(a: Attribution): Channel {
  if (a.src && ALIASES[a.src]) return ALIASES[a.src];
  if (a.ref) return "member_invite";
  if (a.host) {
    for (const [re, ch] of SOCIAL) if (re.test(a.host)) return ch;
    if (SEARCH_HOSTS.test(a.host)) return "search";
    return "other_site";
  }
  return "direct";
}

/** Adds the channel (and who shared it) to a link. */
export function withSrc(link: string, src: Channel | string, via: "admin" | "member" | "" = ""): string {
  const u = new URL(link);
  u.searchParams.set("src", src);
  if (via) u.searchParams.set("via", via);
  return u.toString();
}

// The periods the dashboard can show. "This ..." counts from the start of the week (Monday), month or year, in Indian time; "Last ..." counts back that many days from today.
export const PERIODS = [
  { key: "today", label: "Today" },
  { key: "week", label: "This week" },
  { key: "7d", label: "Last 7 days" },
  { key: "month", label: "This month" },
  { key: "30d", label: "Last 30 days" },
  { key: "year", label: "This year" },
  { key: "365d", label: "Last 12 months" },
  { key: "all", label: "All time" },
] as const;
export type Period = (typeof PERIODS)[number]["key"];
export const parsePeriod = (v: unknown, fallback: Period = "7d"): Period => {
  const legacy: Record<string, Period> = { "1": "today", "7": "7d", "30": "30d", "0": "all" };
  const s = String(v ?? "");
  return (PERIODS.find((p) => p.key === s)?.key ?? legacy[s] ?? fallback) as Period;
};
/** Whether the day-by-day chart suits a period (otherwise month by month), and how many bars it has. */
export const seriesFor = (p: Period): { unit: "day" | "month"; count: number } => (p === "year" || p === "365d" || p === "all" ? { unit: "month", count: 12 } : p === "month" || p === "30d" ? { unit: "day", count: 30 } : { unit: "day", count: 14 });

/** What the admin can share: the pages a new company should land on. */
export const SHARE_TARGETS = [
  { value: "/free-listing", label: "Free listing (explains the free company profile)" },
  { value: "/add-company", label: "Add your company (the form)" },
  { value: "/sign-in?product=tender-connect", label: "Tender Connect sign-up" },
  { value: "/contractors", label: "Find contractors (the directory)" },
] as const;

/** The links that open WhatsApp, LinkedIn and e-mail with the message ready, one tagged link each so the sign-ups can be told apart. */
export function adminShare(site: string, path: string, message: string) {
  const base = `${site.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
  const at = (src: Channel) => withSrc(base, src, "admin");
  const text = (src: Channel) => `${message.trim()}\n${at(src)}`.trim();
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(text("whatsapp"))}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(at("linkedin"))}`,
    linkedinMessage: text("linkedin"),
    email: `mailto:?subject=${encodeURIComponent("Create your free company profile on Bidcore")}&body=${encodeURIComponent(text("email"))}`,
    link: at("link"),
  };
}
