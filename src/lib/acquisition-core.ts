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
}
export const NO_ATTRIBUTION: Attribution = { src: "", via: "", ref: "", host: "" };

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, max) : "");

/** What the address of a landing page and the page the visitor came from say about how they arrived. */
export function readAttribution(search: string, referrer: string, ownHost: string): Attribution {
  const p = new URLSearchParams(search);
  const via = clean(p.get("via"), 10);
  let host = "";
  try {
    host = referrer ? new URL(referrer).hostname.replace(/^www\./, "").toLowerCase() : "";
  } catch {
    host = "";
  }
  if (host && (host === ownHost.replace(/^www\./, "") || host.endsWith(`.${ownHost.replace(/^www\./, "")}`))) host = "";
  return {
    src: clean(p.get("src") ?? p.get("utm_source"), 30),
    via: via === "admin" || via === "member" ? via : "",
    ref: (p.get("ref") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8),
    host: host.replace(/[^a-z0-9.-]/g, "").slice(0, 80),
  };
}

export const hasSignal = (a: Attribution) => !!(a.src || a.ref || a.host);

/** The cookie value is JSON the visitor's browser sent back, so it is read as untrusted. */
export function parseAttribution(raw: string | undefined | null): Attribution {
  if (!raw) return NO_ATTRIBUTION;
  try {
    const j = JSON.parse(raw) as Record<string, unknown>;
    return { src: clean(j.src, 30), via: j.via === "admin" || j.via === "member" ? j.via : "", ref: typeof j.ref === "string" ? j.ref.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) : "", host: clean(j.host, 80) };
  } catch {
    return NO_ATTRIBUTION;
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
