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

/** What the admin can share, in categories for the drop-down: who the outreach is for, and the page its link opens. */
export const SHARE_GROUPS = [
  {
    group: "Invite them to list their company",
    targets: [
      { value: "/free-listing", label: "Contractors and subcontractors (free listing page)" },
      { value: "/add-company?for=builders", label: "Builders (get found, and find subcontractors and suppliers)" },
      { value: "/add-company?for=architects", label: "Architects and engineers (list their practice)" },
      { value: "/add-company?for=suppliers", label: "Suppliers (list their products)" },
      { value: "/add-company", label: "Any company (the add-company form)" },
    ],
  },
  {
    group: "Invite them to use Tender Connect",
    targets: [
      { value: "/products/tender-connect", label: "Developers, EPC and general contractors (find subcontractors)" },
      { value: "/sign-in?product=tender-connect", label: "Tender Connect sign-up" },
    ],
  },
  {
    group: "Help them find companies",
    targets: [{ value: "/contractors", label: "Search the contractor directory" }],
  },
] as const;
/** Every page the admin can share, in one list. */
export const SHARE_TARGETS: readonly { value: string; label: string; group: string }[] = SHARE_GROUPS.flatMap((g) => g.targets.map((t) => ({ ...t, group: g.group })));

/** Who a message is for, and who sends it. All optional: a blank one reads naturally without it. */
export interface ShareWho {
  name?: string; // the person's first name
  company?: string; // their company
  sender?: string; // who signs the message (blank: "The Bidcore team")
}
export type ShareChannel = "whatsapp" | "linkedin" | "email";

// What each page offers, in the words of a message: `offer` says what the company gets, `ask` is the line before the link. The messages never use a person's or a company's name.
const OFFERS: Record<string, { offer: (company: string) => string; ask: string; subject: (company: string) => string }> = {
  "/free-listing": {
    offer: (c) => `${c} can have a free company profile on Bidcore: be found by builders, developers and contractors looking for partners, and receive tender invitations`,
    ask: "You can create the free profile here",
    subject: () => "Free company profile on Bidcore: get found by builders and developers",
  },
  "/add-company": {
    offer: (c) => `${c} can be listed in the Bidcore contractor directory for free, so builders, developers and contractors can find it and invite it to tenders`,
    ask: "You can add your company here",
    subject: () => "Add your company to the Bidcore directory, free",
  },
  "/sign-in?product=tender-connect": {
    offer: (c) => `${c} can use Tender Connect to find contractors, send them a tender package and compare their quotations side by side`,
    ask: "You can sign up for free here",
    subject: () => "Tender Connect: invite contractors and compare quotes",
  },
  "/contractors": {
    offer: () => "you can search the Bidcore directory for contractors and specialty trades by trade and city, and invite them to your tenders",
    ask: "You can browse the directory here",
    subject: () => "Find contractors on Bidcore",
  },
};
const DEFAULT_TARGET = "/free-listing";

// Outreach for one kind of reader, each with its own page to land on. Every message is meant to be read in about 20 seconds: up to 75 words (WhatsApp 60, a post 40), a short list, one ask.
// The benefits are only what the site does: the directory (search by trade, profession and city, a profile with projects, products and contact details, enquiries),
// and Tender Connect (invite from your network or the directory, quotations compared side by side, a supplier or contractor answers and quotes free in the browser).
interface Audience {
  subject: string;
  intro: string; // on its own in LinkedIn, after "I am reaching out from Bidcore." in the e-mail
  lead: string; // the line before the list
  benefits: string[];
  short: string; // the WhatsApp text, one paragraph
  ask: string; // the line before the link
  post: string; // the quick LinkedIn post
}
const AUDIENCES: Record<string, Audience> = {
  // companies to list: contractors and subcontractors
  "/free-listing": {
    subject: "Free company profile on Bidcore: get found by builders and developers",
    intro: "We are connecting contractors across India with the builders and developers looking for them, and would love to have your company in our network.",
    lead: "A free Bidcore profile lets you:",
    benefits: ["get found in our directory by trade and city", "show your contact details and best projects", "receive tender invitations and send quotations"],
    short: "We are connecting contractors across India with the builders and developers looking for them. A free Bidcore profile gets you found by trade and city and brings you tender invitations. Reply with your details and we will set it up, or create it yourself",
    ask: "Create it here, or reply with your details and we will set it up",
    post: "Contractor, consultant or supplier in India? Create a free company profile on Bidcore: get found by builders and developers, and receive tender invitations. #construction #contractors #tenders",
  },
  "/add-company": {
    subject: "Add your company to the Bidcore directory, free",
    intro: "We are connecting contractors across India with the builders and developers looking for them, and would love to have your company in our network.",
    lead: "A free Bidcore profile lets you:",
    benefits: ["get found in our directory by trade and city", "show your contact details and best projects", "receive tender invitations and send quotations"],
    short: "We are connecting contractors across India with the builders and developers looking for them. A free Bidcore profile gets you found by trade and city and brings you tender invitations. Reply with your details and we will set it up, or create it yourself",
    ask: "Create it here, or reply with your details and we will set it up",
    post: "Is your company in the Bidcore contractor directory yet? List it for free and get found by builders, developers and contractors across India. #construction #contractors #India",
  },
  // developers, EPC contractors and general contractors: they hire subcontractors
  "/products/tender-connect": {
    subject: "Find subcontractors and compare their bids with Tender Connect",
    intro: "Tender Connect by Bidcore helps developers, EPC and general contractors find subcontractors and compare their bids in one place.",
    lead: "With Tender Connect you can:",
    benefits: [
      "find subcontractors by trade and specialization",
      "request quotes and compare bids side by side",
      "build your own network of trusted contractors",
      "invite contractors from the Bidcore directory across India",
    ],
    short: "Tender Connect by Bidcore helps you find subcontractors by trade and specialization, request quotes, compare bids side by side and invite contractors from the Bidcore directory across India",
    ask: "Take a look and get started here",
    post: "Developer, EPC or general contractor? Find subcontractors by trade and specialization, compare their bids side by side with Tender Connect, and invite contractors from the Bidcore directory across India. #construction #EPC #tenders",
  },
  "/add-company?for=suppliers": {
    subject: "Get your products in front of contractors and builders on Bidcore",
    intro: "Bidcore is a construction network for India where contractors and builders search for suppliers by what they supply and by city.",
    lead: "A free supplier profile lets you:",
    benefits: ["get found by contractors and builders", "list your products, projects and contact details", "receive enquiries and requests for quotations"],
    short: "Bidcore is a construction network for India. A free supplier profile gets your company found by contractors and builders, and brings you enquiries and requests for quotations",
    ask: "Create your free supplier profile here",
    post: "Supplier of construction materials or equipment in India? List your company on Bidcore for free: get found by contractors and builders, show your products and receive enquiries. #construction #suppliers #India",
  },
  "/add-company?for=architects": {
    subject: "A free practice profile for architects and engineers on Bidcore",
    intro: "Bidcore is a construction network for India where developers, builders and contractors search for architects, engineers and consultants.",
    lead: "A free practice profile lets you:",
    benefits: ["get found by profession and city", "show your projects and contact details", "receive enquiries from people who want to work with you"],
    short: "Bidcore is a construction network for India. A free profile for your practice gets you found by developers, builders and contractors searching for architects, engineers and consultants, and lets you show your projects",
    ask: "Create your free profile here",
    post: "Architect, engineer or consultant in India? Create a free practice profile on Bidcore: get found by developers, builders and contractors and show your projects. #architecture #engineering #construction",
  },
  "/add-company?for=builders": {
    subject: "Get found as a builder, and find subcontractors and suppliers on Bidcore",
    intro: "Bidcore is a construction network for India. For builders it works both ways: get found by owners and developers, and find the subcontractors and suppliers you need.",
    lead: "A free profile lets you:",
    benefits: ["show your projects and contact details", "get found by owners, developers and contractors", "find subcontractors and suppliers by trade", "compare their quotations through Tender Connect"],
    short: "Bidcore is a construction network for India. For builders it works both ways: a free profile gets you found by owners and developers, and Tender Connect helps you find subcontractors and suppliers and compare their quotes",
    ask: "Create your free profile and see how it works here",
    post: "Builder in India? List your company on Bidcore for free to get found by owners and developers, and find subcontractors and suppliers to quote your work. #construction #builders #India",
  },
};

/** The WhatsApp text, or the e-mail and LinkedIn message, of an audience. */
function audienceBody(a: Audience, hello: string, channel: ShareChannel): string {
  if (channel === "whatsapp") return `${hello}\n\n${a.short}.\n\n${a.ask.startsWith("Create it here") ? "Create it here:" : `${a.ask}:`}`;
  const lead = channel === "email" ? "I am reaching out from Bidcore. " : "";
  return `${hello}\n\n${lead}${a.intro}\n\n${a.lead}\n${a.benefits.map((b) => `- ${b}`).join("\n")}\n\n${a.ask}:`;
}

const cleanText = (v: string | undefined) => (v ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
const upFirst = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** A ready outreach message for a channel, without the link (the link is added after it). WhatsApp is short and friendly, LinkedIn and e-mail are the full note. A name and company are optional and the admin page leaves them out: "Hi," and "your company". */
export function shareMessage(channel: ShareChannel, target: string, who: ShareWho = {}): { subject: string; body: string } {
  const o = OFFERS[target] ?? OFFERS[DEFAULT_TARGET];
  const first = cleanText(who.name).split(" ")[0];
  const co = cleanText(who.company) || "your company";
  const hello = first ? `Hi ${first},` : "Hi,";
  const subject = o.subject(co);
  const aud = AUDIENCES[target];
  if (aud) return { subject: aud.subject, body: audienceBody(aud, hello, channel) };
  if (channel === "whatsapp") return { subject, body: `${hello}\n\nQuick note from Bidcore, the construction network for India: ${o.offer(co)}.\n\n${o.ask}, it is free:` };
  if (channel === "linkedin") {
    return {
      subject,
      body: `${hello}\n\nI am reaching out from Bidcore, a platform that connects construction companies in India with builders, developers and contractors. ${upFirst(o.offer(co))}.\n\n${o.ask}:`,
    };
  }
  return {
    subject,
    body: `${hello}\n\nBidcore is a platform that connects construction companies in India with builders, developers and contractors who are looking for trusted partners.\n\n${upFirst(o.offer(co))}. It is free, and it takes only a few minutes.\n\n${o.ask}:`,
  };
}

// A quick line for a LinkedIn post (the feed, not a private message), one for each page. LinkedIn takes only the link from a share, so the line is copied to paste above it.
const POSTS: Record<string, string> = {
  "/free-listing": "Contractor, consultant or supplier in India? Create a free company profile on Bidcore: get found by builders and developers, and receive tender invitations. #construction #contractors #tenders",
  "/add-company": "Is your company in the Bidcore contractor directory yet? List it for free and get found by builders, developers and contractors across India. #construction #contractors #India",
  "/sign-in?product=tender-connect": "Find contractors, invite them to a tender and compare their quotations side by side with Tender Connect. Sign up free. #construction #tenders #procurement",
  "/contractors": "Looking for a contractor or a specialty trade? Search the Bidcore directory by trade and city. #construction #contractors #India",
};
/** The quick line for a LinkedIn post about a page, without the link. */
export const sharePost = (target: string): string => AUDIENCES[target]?.post ?? POSTS[target] ?? POSTS[DEFAULT_TARGET];

/** One line for a comment under someone else's LinkedIn post. It covers every kind of reader (contractors, suppliers, architects, engineers, builders and developers), so it is the same for every page. */
export const SHARE_COMMENT = "Contractors, suppliers, architects, engineers and builders: get found, and find each other, on Bidcore, a free construction network for India. Join free:";

/** The sign-off of the e-mail, which goes after the link. */
export const shareSignOff = (who: ShareWho = {}): string => {
  const sender = cleanText(who.sender);
  return sender ? `Regards,\n${sender}\nBidcore` : "Regards,\nThe Bidcore team";
};

/** A phone number for wa.me: digits only, a 10-digit Indian number gets 91 in front. Empty when it does not look like a number. */
export function waNumber(raw: string | undefined): string {
  let d = (raw ?? "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  if (d.length === 10) d = `91${d}`;
  return d.length >= 11 && d.length <= 15 ? d : "";
}

const validEmail = (v: string | undefined) => /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test((v ?? "").trim());

/** The links that open WhatsApp, LinkedIn and e-mail with the message ready, one tagged link each so the sign-ups can be told apart.
 *  `message` is one text for all three, or one for each; `to` addresses the WhatsApp message and the e-mail to a person. */
export function adminShare(
  site: string,
  path: string,
  message: string | Partial<Record<ShareChannel, string>>,
  to: { phone?: string; email?: string; subject?: string; signOff?: string; post?: string; comment?: string } = {},
) {
  const base = `${site.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
  const at = (src: Channel) => withSrc(base, src, "admin");
  const msg = (ch: ShareChannel) => (typeof message === "string" ? message : (message[ch] ?? "")).trim();
  const text = (ch: ShareChannel, tail = "") => `${msg(ch)}\n${at(ch)}${tail}`.trim();
  const emailText = text("email", to.signOff ? `\n\n${to.signOff}` : "");
  const subject = (to.subject ?? "").trim() || "Create your free company profile on Bidcore";
  const who = validEmail(to.email) ? (to.email ?? "").trim() : "";
  return {
    whatsapp: `https://wa.me/${waNumber(to.phone)}?text=${encodeURIComponent(text("whatsapp"))}`,
    whatsappText: text("whatsapp"),
    // LinkedIn cannot open a message with text in it, so the message is copied and LinkedIn messaging is opened
    linkedin: "https://www.linkedin.com/messaging/",
    linkedinMessage: text("linkedin"),
    // a post in the feed: LinkedIn's share page takes only the link, so the quick line is copied to paste above it
    linkedinPost: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(at("linkedin"))}`,
    // a comment under someone else's post: one line, then the tagged link, on the same line
    commentText: `${(to.comment ?? "").trim()} ${at("linkedin")}`.trim(),
    postText: `${(to.post ?? "").trim()}
${at("linkedin")}`.trim(),
    email: `mailto:${who}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(emailText)}`,
    emailText,
    link: at("link"),
  };
}
