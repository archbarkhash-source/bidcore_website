// Acquisition: where new members and company profiles come from. A new member's channel is stored once, at sign-up (signup_sources); the admin dashboard counts members, company
// profiles and Tender Connect accounts by period and channel. Days are Indian days (Asia/Kolkata). Tables are created on first use (not in prisma/schema.prisma on purpose).
import "server-only";
import { db } from "@/lib/db";
import { ensureSchema } from "@/lib/schema-version";
import { ensureTables } from "@/lib/directory";
import { ensureSoftwareTables } from "@/lib/software-gateway";
import { completionReport } from "@/lib/admin-completion";
import { NO_FILTER } from "@/lib/admin-companies-core";
import { CHANNELS, channelOf, seriesFor, type Attribution, type Channel, type Client, type Period } from "@/lib/acquisition-core";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS signup_sources (
     user_id    TEXT PRIMARY KEY,
     channel    TEXT NOT NULL,
     via        TEXT,
     ref        TEXT,
     host       TEXT,
     platform   TEXT NOT NULL DEFAULT 'website',
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS signup_sources_channel ON signup_sources (channel, created_at)`,
  // the full journey: the first page opened and when, the campaign tags, the device, the place (country / state / city from the host's IP lookup, never the IP itself) and the sign-up page
  `ALTER TABLE signup_sources ADD COLUMN IF NOT EXISTS landing TEXT`,
  `ALTER TABLE signup_sources ADD COLUMN IF NOT EXISTS first_seen_at TIMESTAMPTZ`,
  `ALTER TABLE signup_sources ADD COLUMN IF NOT EXISTS medium TEXT`,
  `ALTER TABLE signup_sources ADD COLUMN IF NOT EXISTS campaign TEXT`,
  `ALTER TABLE signup_sources ADD COLUMN IF NOT EXISTS content TEXT`,
  `ALTER TABLE signup_sources ADD COLUMN IF NOT EXISTS device TEXT`,
  `ALTER TABLE signup_sources ADD COLUMN IF NOT EXISTS browser TEXT`,
  `ALTER TABLE signup_sources ADD COLUMN IF NOT EXISTS os TEXT`,
  `ALTER TABLE signup_sources ADD COLUMN IF NOT EXISTS country TEXT`,
  `ALTER TABLE signup_sources ADD COLUMN IF NOT EXISTS region TEXT`,
  `ALTER TABLE signup_sources ADD COLUMN IF NOT EXISTS city TEXT`,
  `ALTER TABLE signup_sources ADD COLUMN IF NOT EXISTS signup_page TEXT`,
  `CREATE TABLE IF NOT EXISTS invite_codes (user_id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS invite_emails (id SERIAL PRIMARY KEY, inviter_id TEXT NOT NULL, email_hash TEXT NOT NULL, sent_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS invite_joins (user_id TEXT PRIMARY KEY, code TEXT NOT NULL, inviter_id TEXT NOT NULL, joined_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS profile_requests (company_key TEXT PRIMARY KEY, last_sent_at TIMESTAMPTZ NOT NULL DEFAULT now(), times INTEGER NOT NULL DEFAULT 1)`,
  // companies that were added before they had a date: a member's company is dated by the member's sign-up (the closest record there is)
  `UPDATE directory_companies d SET created_at = (u."createdAt" AT TIME ZONE 'UTC') FROM users u WHERE d.key = 'member:' || u.id AND d.created_at IS NULL`,
];
async function ensure() {
  await ensureTables();
  await ensureSchema("acquisition", SCHEMA);
}

/** A new member: remember how they arrived. `platform` is "tender_connect" when they signed up for Tender Connect, else "website". Never fails the sign-up. */
export interface SignupContext {
  client: Client;
  country: string;
  region: string;
  city: string;
  page: string; // the sign-up page the person finished on
}
export async function recordSignup(userId: string, a: Attribution, platform: "website" | "tender_connect", ctx?: SignupContext): Promise<void> {
  try {
    await ensure();
    const v = (x: string | undefined) => x || null;
    await db.$executeRawUnsafe(
      `INSERT INTO signup_sources (user_id, channel, via, ref, host, platform, landing, first_seen_at, medium, campaign, content, device, browser, os, country, region, city, signup_page)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::timestamptz, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18) ON CONFLICT (user_id) DO NOTHING`,
      userId,
      channelOf(a),
      v(a.via),
      v(a.ref),
      v(a.host),
      platform,
      v(a.landing),
      a.at || null,
      v(a.medium),
      v(a.campaign),
      v(a.content),
      v(ctx?.client.device),
      v(ctx?.client.browser),
      v(ctx?.client.os),
      v(ctx?.country),
      v(ctx?.region),
      v(ctx?.city),
      v(ctx?.page),
    );
  } catch {
    /* the dashboard is a convenience; the sign-up goes on */
  }
}

export type { Period };

export interface ChannelRow {
  channel: Channel;
  signups: number;
  profiles: number;
  tenderConnect: number;
}
export interface Report {
  period: Period;
  kpis: {
    signups: number;
    signupsTenderConnect: number; // of them, signed up for Tender Connect
    profiles: number; // company profiles added (members' and Bidcore's)
    profilesByMembers: number;
    tcAccounts: number;
    tcTrial: number;
    tcLicensed: number;
    tcWeb: number;
    trialsStarted: number;
    invitesSent: number; // invitation e-mails sent by members
    invitedJoined: number; // people who signed up through a member's invite link
    completionRequests: number;
  };
  totals: { members: number; membersWithProfile: number; companies: number; verified: number; avgCompletion: number };
  channels: ChannelRow[];
  series: { unit: "day" | "month"; points: { key: string; signups: number; profiles: number; tenderConnect: number }[] };
  recent: { name: string; company: string; at: string; channel: Channel; platform: string; via: string | null; hasProfile: boolean }[];
}

const IST_NOW = `(now() AT TIME ZONE 'Asia/Kolkata')`;
const START = (p: Period) => {
  switch (p) {
    case "today": return `date_trunc('day', ${IST_NOW}) AT TIME ZONE 'Asia/Kolkata'`;
    case "week": return `date_trunc('week', ${IST_NOW}) AT TIME ZONE 'Asia/Kolkata'`; // Monday
    case "7d": return `(date_trunc('day', ${IST_NOW}) - interval '6 days') AT TIME ZONE 'Asia/Kolkata'`;
    case "month": return `date_trunc('month', ${IST_NOW}) AT TIME ZONE 'Asia/Kolkata'`;
    case "30d": return `(date_trunc('day', ${IST_NOW}) - interval '29 days') AT TIME ZONE 'Asia/Kolkata'`;
    case "year": return `date_trunc('year', ${IST_NOW}) AT TIME ZONE 'Asia/Kolkata'`;
    case "365d": return `(date_trunc('day', ${IST_NOW}) - interval '364 days') AT TIME ZONE 'Asia/Kolkata'`;
    default: return `'epoch'::timestamptz`;
  }
};
/** The chart's bars: one per day (14 or 30) or per month (12), counting the three things the dashboard follows. */
const seriesSql = (p: Period) => {
  const { unit, count } = seriesFor(p);
  const step = unit === "day" ? "1 day" : "1 month";
  const first = unit === "day" ? `date_trunc('day', ${IST_NOW}) - interval '${count - 1} days'` : `date_trunc('month', ${IST_NOW}) - interval '${count - 1} months'`;
  const last = `date_trunc('${unit}', ${IST_NOW})`;
  const at = (col: string) => `date_trunc('${unit}', ${col} AT TIME ZONE 'Asia/Kolkata') = d`; // col must be a timestamptz
  return `WITH bars AS (SELECT generate_series(${first}, ${last}, interval '${step}') AS d)
          SELECT to_char(d, 'YYYY-MM-DD') AS day,
                 (SELECT COUNT(*) FROM users WHERE ${at(`("createdAt" AT TIME ZONE 'UTC')`)}) AS signups,
                 (SELECT COUNT(*) FROM directory_companies WHERE ${at("created_at")}) AS profiles,
                 (SELECT COUNT(*) FROM tc_accounts WHERE ${at("created_at")}) AS tc
            FROM bars ORDER BY d`;
};
const num = (v: unknown) => Number(v ?? 0);
const safe = async <T>(p: Promise<T>, fallback: T): Promise<T> => {
  try {
    return await p;
  } catch {
    return fallback;
  }
};

export async function acquisitionReport(period: Period): Promise<Report> {
  await ensure();
  await safe(ensureSoftwareTables(), undefined);
  const s = START(period);
  const q = <T>(sql: string) => safe(db.$queryRawUnsafe<T[]>(sql), [] as T[]);

  const [signups, profiles, tc, tcKinds, one, daily, recent, avg] = await Promise.all([
    q<{ ch: string; n: bigint; tcn: bigint }>(
      `SELECT COALESCE(sr.channel, 'direct') AS ch, COUNT(*) AS n, COUNT(*) FILTER (WHERE sr.platform = 'tender_connect') AS tcn
         FROM users u LEFT JOIN signup_sources sr ON sr.user_id = u.id WHERE (u."createdAt" AT TIME ZONE 'UTC') >= ${s} GROUP BY 1`,
    ),
    q<{ ch: string; n: bigint }>(
      `SELECT CASE WHEN d.key LIKE 'member:%' THEN COALESCE(sr.channel, 'direct') ELSE 'bidcore' END AS ch, COUNT(*) AS n
         FROM directory_companies d LEFT JOIN signup_sources sr ON d.key = 'member:' || sr.user_id WHERE d.created_at >= ${s} GROUP BY 1`,
    ),
    q<{ ch: string; n: bigint }>(
      `SELECT COALESCE((SELECT sr.channel FROM tc_account_users au JOIN signup_sources sr ON sr.user_id = au.user_id WHERE au.account_id = a.id LIMIT 1), 'direct') AS ch, COUNT(*) AS n
         FROM tc_accounts a WHERE a.created_at >= ${s} GROUP BY 1`,
    ),
    q<{ kind: string; n: bigint }>(
      `SELECT CASE WHEN EXISTS (SELECT 1 FROM tc_account_tenants t WHERE t.account_id = a.id AND t.tenant_id LIKE 'lic:%') THEN 'licensed'
                   WHEN EXISTS (SELECT 1 FROM tc_account_tenants t WHERE t.account_id = a.id) THEN 'trial' ELSE 'web' END AS kind, COUNT(*) AS n
         FROM tc_accounts a WHERE a.created_at >= ${s} GROUP BY 1`,
    ),
    q<Record<string, bigint>>(
      `SELECT (SELECT COUNT(*) FROM users WHERE ("tenderTrialStartedAt" AT TIME ZONE 'UTC') >= ${s}) AS trials,
              (SELECT COUNT(*) FROM invite_emails WHERE sent_at >= ${s}) AS invites,
              (SELECT COUNT(*) FROM invite_joins WHERE joined_at >= ${s}) AS joined,
              (SELECT COUNT(*) FROM profile_requests WHERE last_sent_at >= ${s}) AS requests,
              (SELECT COUNT(*) FROM users) AS members,
              (SELECT COUNT(*) FROM directory_companies WHERE key LIKE 'member:%' AND listed) AS with_profile,
              (SELECT COUNT(*) FROM directory_companies WHERE listed) AS companies,
              (SELECT COUNT(*) FROM directory_companies WHERE admin_verified_at IS NOT NULL) AS verified`,
    ),
    q<{ day: string; signups: bigint; profiles: bigint; tc: bigint }>(seriesSql(period)),
    q<{ name: string; company: string; at: Date; channel: string | null; platform: string | null; via: string | null; has: boolean }>(
      `SELECT u.name, u."companyName" AS company, u."createdAt" AS at, sr.channel, sr.platform, sr.via,
              EXISTS (SELECT 1 FROM directory_companies d WHERE d.key = 'member:' || u.id AND d.listed) AS has
         FROM users u LEFT JOIN signup_sources sr ON sr.user_id = u.id ORDER BY u."createdAt" DESC LIMIT 15`,
    ),
    safe(completionReport(NO_FILTER, 101).then((r) => r.average), 0),
  ]);

  const byChannel = new Map<Channel, ChannelRow>(CHANNELS.map((c) => [c, { channel: c, signups: 0, profiles: 0, tenderConnect: 0 }]));
  const known = (c: string): Channel => ((CHANNELS as readonly string[]).includes(c) ? (c as Channel) : "direct");
  for (const r of signups) byChannel.get(known(r.ch))!.signups += num(r.n);
  let byBidcore = 0;
  for (const r of profiles) {
    if (r.ch === "bidcore") byBidcore += num(r.n);
    else byChannel.get(known(r.ch))!.profiles += num(r.n);
  }
  for (const r of tc) byChannel.get(known(r.ch))!.tenderConnect += num(r.n);
  const kind = (k: string) => num(tcKinds.find((x) => x.kind === k)?.n);
  const o = one[0] ?? {};
  const profilesByMembers = [...byChannel.values()].reduce((n, c) => n + c.profiles, 0);

  return {
    period,
    kpis: {
      signups: signups.reduce((n, r) => n + num(r.n), 0),
      signupsTenderConnect: signups.reduce((n, r) => n + num(r.tcn), 0),
      profiles: profilesByMembers + byBidcore,
      profilesByMembers,
      tcAccounts: tc.reduce((n, r) => n + num(r.n), 0),
      tcTrial: kind("trial"),
      tcLicensed: kind("licensed"),
      tcWeb: kind("web"),
      trialsStarted: num(o.trials),
      invitesSent: num(o.invites),
      invitedJoined: num(o.joined),
      completionRequests: num(o.requests),
    },
    totals: { members: num(o.members), membersWithProfile: num(o.with_profile), companies: num(o.companies), verified: num(o.verified), avgCompletion: avg },
    channels: [...byChannel.values()].filter((c) => c.signups || c.profiles || c.tenderConnect).sort((a, b) => b.signups + b.profiles + b.tenderConnect - (a.signups + a.profiles + a.tenderConnect)),
    series: { unit: seriesFor(period).unit, points: daily.map((d) => ({ key: d.day, signups: num(d.signups), profiles: num(d.profiles), tenderConnect: num(d.tc) })) },
    recent: recent.map((r) => ({ name: r.name, company: r.company, at: r.at.toISOString(), channel: known(r.channel ?? "direct"), platform: r.platform ?? "website", via: r.via, hasProfile: r.has })),
  };
}

// ---- What people do after they arrive: downloads, trials, use of the installed program, and the contractor directory (enquiries, contact details opened).
// Only things this website really records are counted. Clicks on the download / sign-up buttons and directory searches are NOT recorded, so they are not here.
export interface Usage {
  software: {
    downloads: number; // downloads of an installer in the period (each press of Download for Windows by a signed-in member)
    downloaders: number; // different members who downloaded in the period
    downloadsAll: number;
    trialsStarted: number; // programs whose 30-day trial was registered with this website in the period (the program was opened with an internet connection)
    trialsAll: number;
    installsSeen: number; // different computers that have connected to this website, all time
    active7: number; // of those, connected in the last 7 days
    active30: number; // connected in the last 30 days
    versions: Top[]; // program versions on the computers seen in the last 30 days
    tendersPublished: number; // tenders created from the program in the period (a sign the program is used on real work)
    tendersAll: number;
  };
  directory: {
    enquiries: number; // messages sent to a company through the Enquire button, in the period
    enquirers: number; // different members who sent one
    enquiriesAll: number;
    companiesEnquired: number; // different companies that were enquired
    topCompanies: Top[];
    contactViews: number; // times a member opened a company's contact details (one per company per member per day), in the period
    contactViewers: number;
  };
}

export async function acquisitionUsage(period: Period): Promise<Usage> {
  await ensure();
  await safe(ensureSoftwareTables(), undefined);
  const s = START(period);
  const one = (sql: string) => safe(db.$queryRawUnsafe<Record<string, bigint>[]>(sql).then((r) => r[0] ?? {}), {} as Record<string, bigint>);
  const [dl, tr, ins, ten, enq, cv, vers, top] = await Promise.all([
    one(`SELECT COUNT(*) FILTER (WHERE at >= ${s}) AS n, COUNT(DISTINCT user_id) FILTER (WHERE at >= ${s}) AS people, COUNT(*) AS total FROM software_downloads`),
    one(`SELECT COUNT(*) FILTER (WHERE started_at >= ${s}) AS n, COUNT(*) AS total FROM software_trials`),
    one(`SELECT COUNT(DISTINCT machine) AS seen, COUNT(DISTINCT machine) FILTER (WHERE last_seen_at >= now() - interval '7 days') AS a7, COUNT(DISTINCT machine) FILTER (WHERE last_seen_at >= now() - interval '30 days') AS a30 FROM software_activations`),
    one(`SELECT COUNT(*) FILTER (WHERE created_at >= ${s}) AS n, COUNT(*) AS total FROM tc_tenders`),
    one(`SELECT COUNT(*) FILTER (WHERE created_at >= ${s}) AS n, COUNT(DISTINCT member_id) FILTER (WHERE created_at >= ${s}) AS people, COUNT(*) AS total, COUNT(DISTINCT company_key) FILTER (WHERE created_at >= ${s}) AS companies FROM company_enquiries`),
    one(`SELECT COUNT(*) AS n, COUNT(DISTINCT member_id) AS people FROM directory_contact_views WHERE day >= (${s} AT TIME ZONE 'Asia/Kolkata')::date`),
    safe(db.$queryRawUnsafe<{ value: string; n: bigint }[]>(`SELECT COALESCE(app_version, '(not known)') AS value, COUNT(DISTINCT machine) AS n FROM software_activations WHERE last_seen_at >= now() - interval '30 days' GROUP BY 1 ORDER BY n DESC LIMIT 8`), [] as { value: string; n: bigint }[]),
    safe(db.$queryRawUnsafe<{ value: string; n: bigint }[]>(`SELECT COALESCE(d.name, e.company_key) AS value, COUNT(*) AS n FROM company_enquiries e LEFT JOIN directory_companies d ON d.key = e.company_key WHERE e.created_at >= ${s} GROUP BY 1 ORDER BY n DESC LIMIT 8`), [] as { value: string; n: bigint }[]),
  ]);
  return {
    software: {
      downloads: num(dl.n), downloaders: num(dl.people), downloadsAll: num(dl.total), trialsStarted: num(tr.n), trialsAll: num(tr.total),
      installsSeen: num(ins.seen), active7: num(ins.a7), active30: num(ins.a30), versions: vers.map((r) => ({ value: r.value, n: num(r.n) })),
      tendersPublished: num(ten.n), tendersAll: num(ten.total),
    },
    directory: {
      enquiries: num(enq.n), enquirers: num(enq.people), enquiriesAll: num(enq.total), companiesEnquired: num(enq.companies), topCompanies: top.map((r) => ({ value: r.value, n: num(r.n) })),
      contactViews: num(cv.n), contactViewers: num(cv.people),
    },
  };
}

// ---- Every detail of where people come from and how: a ranked list for each question, and the journey of each member.
export interface Top {
  value: string;
  n: number;
}
export interface Details {
  landing: Top[]; // the first page they opened
  referrers: Top[]; // the site they came from
  campaigns: Top[]; // utm campaign (or medium) of the link
  devices: Top[];
  browsers: Top[];
  systems: Top[];
  countries: Top[];
  regions: Top[];
  cities: Top[];
  signupPages: Top[]; // the sign-up page they finished on
  inviters: Top[]; // members whose invite link brought people
  speed: { tracked: number; sameDay: number; withinWeek: number; medianHours: number | null }; // from first visit to sign-up
  funnel: { signups: number; withProfile: number; tenderConnect: number; verified: number }; // of the members who joined in the period
}


export async function acquisitionDetails(period: Period): Promise<Details> {
  await ensure();
  await safe(ensureSoftwareTables(), undefined);
  const s = START(period);
  const top = (col: "landing" | "host" | "campaign" | "device" | "browser" | "os" | "country" | "region" | "city" | "signup_page", coalesce = "") =>
    safe(
      db.$queryRawUnsafe<{ value: string; n: bigint }[]>(
        `SELECT COALESCE(NULLIF(${coalesce || `sr.${col}`}, ''), '(not known)') AS value, COUNT(*) AS n FROM users u JOIN signup_sources sr ON sr.user_id = u.id WHERE (u."createdAt" AT TIME ZONE 'UTC') >= ${s} GROUP BY 1 ORDER BY n DESC, 1 LIMIT 10`,
      ),
      [],
    ).then((r) => r.map((x) => ({ value: x.value, n: num(x.n) })));
  const [landing, referrers, campaigns, devices, browsers, systems, countries, regions, cities, signupPages, inviters, speed, funnel] = await Promise.all([
    top("landing"),
    top("host"),
    top("campaign", `COALESCE(NULLIF(sr.campaign, ''), NULLIF(sr.medium, ''))`),
    top("device"),
    top("browser"),
    top("os"),
    top("country"),
    top("region"),
    top("city"),
    top("signup_page"),
    safe(
      db.$queryRawUnsafe<{ value: string; n: bigint }[]>(
        `SELECT i.name || CASE WHEN i."companyName" <> '' THEN ' (' || i."companyName" || ')' ELSE '' END AS value, COUNT(*) AS n
           FROM invite_joins j JOIN users i ON i.id = j.inviter_id JOIN users u ON u.id = j.user_id WHERE (u."createdAt" AT TIME ZONE 'UTC') >= ${s} GROUP BY 1 ORDER BY n DESC LIMIT 10`,
      ),
      [],
    ).then((r) => r.map((x) => ({ value: x.value, n: num(x.n) }))),
    safe(
      db.$queryRawUnsafe<{ tracked: bigint; same: bigint; week: bigint; median: number | null }[]>(
        `SELECT COUNT(*) AS tracked,
                COUNT(*) FILTER (WHERE (u."createdAt" AT TIME ZONE 'UTC') - sr.first_seen_at < interval '24 hours') AS same,
                COUNT(*) FILTER (WHERE (u."createdAt" AT TIME ZONE 'UTC') - sr.first_seen_at < interval '7 days') AS week,
                percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM ((u."createdAt" AT TIME ZONE 'UTC') - sr.first_seen_at)) / 3600) AS median
           FROM users u JOIN signup_sources sr ON sr.user_id = u.id WHERE (u."createdAt" AT TIME ZONE 'UTC') >= ${s} AND sr.first_seen_at IS NOT NULL`,
      ),
      [],
    ),
    safe(
      db.$queryRawUnsafe<{ signups: bigint; profile: bigint; tc: bigint; verified: bigint }[]>(
        `SELECT COUNT(*) AS signups,
                COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM directory_companies d WHERE d.key = 'member:' || u.id AND d.listed)) AS profile,
                COUNT(*) FILTER (WHERE u."tenderTrialStartedAt" IS NOT NULL OR EXISTS (SELECT 1 FROM tc_account_users t WHERE t.user_id = u.id)) AS tc,
                COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM directory_companies d WHERE d.key = 'member:' || u.id AND d.admin_verified_at IS NOT NULL)) AS verified
           FROM users u WHERE (u."createdAt" AT TIME ZONE 'UTC') >= ${s}`,
      ),
      [],
    ),
  ]);
  const sp = speed[0];
  const f = funnel[0];
  return {
    landing, referrers, campaigns, devices, browsers, systems, countries, regions, cities, signupPages, inviters,
    speed: { tracked: num(sp?.tracked), sameDay: num(sp?.same), withinWeek: num(sp?.week), medianHours: sp?.median == null ? null : Math.round(Number(sp.median) * 10) / 10 },
    funnel: { signups: num(f?.signups), withProfile: num(f?.profile), tenderConnect: num(f?.tc), verified: num(f?.verified) },
  };
}

export interface MemberJourney {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  joinedAt: string;
  channel: Channel;
  via: string | null;
  platform: string;
  invitedBy: string | null;
  landing: string | null;
  firstSeenAt: string | null;
  referrer: string | null;
  campaign: string | null;
  device: string | null;
  browser: string | null;
  os: string | null;
  place: string | null;
  signupPage: string | null;
  hasProfile: boolean;
  profileSlug: string | null; // the address of their public company page
  profileId: number | null; // the directory record behind it, so the admin can remove a fake profile from here
  profileDeleted: boolean; // no profile now, and the admin deleted one for this member (from the change log)
  tenderConnect: boolean;
  verified: boolean;
  tracked: boolean; // false = joined before tracking began
}

/** The members who joined in the period, newest first, with their whole journey. `channel` and `q` (name, company, e-mail) narrow the list. */
export async function acquisitionMembers(period: Period, channel: string, q: string): Promise<{ members: MemberJourney[]; total: number }> {
  await ensure();
  await safe(ensureSoftwareTables(), undefined);
  const params: unknown[] = [];
  const where = [`(u."createdAt" AT TIME ZONE 'UTC') >= ${START(period)}`];
  if (channel === "direct") where.push(`COALESCE(sr.channel, 'direct') = 'direct'`);
  else if ((CHANNELS as readonly string[]).includes(channel)) {
    params.push(channel);
    where.push(`sr.channel = $${params.length}`);
  }
  const needle = q.trim().slice(0, 80).replace(/[!%_]/g, (c) => `!${c}`);
  if (needle) {
    params.push(`%${needle}%`);
    where.push(`(u.name ILIKE $${params.length} ESCAPE '!' OR u."companyName" ILIKE $${params.length} ESCAPE '!' OR u.email ILIKE $${params.length} ESCAPE '!')`);
  }
  const rows = await safe(
    db.$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT u.id, u.name, u."companyName" AS company, u.email, u.phone, u."createdAt" AS joined, sr.user_id IS NOT NULL AS tracked, COALESCE(sr.channel, 'direct') AS channel, sr.via, COALESCE(sr.platform, 'website') AS platform,
              inv.name AS invited_by, sr.landing, sr.first_seen_at, sr.host, COALESCE(NULLIF(sr.campaign, ''), NULLIF(sr.medium, '')) AS campaign, sr.device, sr.browser, sr.os,
              NULLIF(concat_ws(', ', NULLIF(sr.city, ''), NULLIF(sr.region, ''), NULLIF(sr.country, '')), '') AS place, sr.signup_page,
              EXISTS (SELECT 1 FROM directory_companies d WHERE d.key = 'member:' || u.id AND d.listed) AS has_profile,
              (SELECT d.slug FROM directory_companies d WHERE d.key = 'member:' || u.id AND d.listed) AS profile_slug,
              (SELECT d.id FROM directory_companies d WHERE d.key = 'member:' || u.id) AS profile_id,
              EXISTS (SELECT 1 FROM site_admin_audit a WHERE a.action = 'company_remove'
                        AND (a.after->>'key' = 'member:' || u.id
                             OR (a.before->>'member' = 'true' AND (lower(btrim(a.before->>'email')) = lower(btrim(u.email)) OR lower(btrim(a.before->>'name')) = lower(btrim(u."companyName")))))) AS profile_deleted,
              (u."tenderTrialStartedAt" IS NOT NULL OR EXISTS (SELECT 1 FROM tc_account_users t WHERE t.user_id = u.id)) AS tc,
              EXISTS (SELECT 1 FROM directory_companies d WHERE d.key = 'member:' || u.id AND d.admin_verified_at IS NOT NULL) AS verified
         FROM users u LEFT JOIN signup_sources sr ON sr.user_id = u.id
         LEFT JOIN invite_codes ic ON ic.code = sr.ref LEFT JOIN users inv ON inv.id = ic.user_id
        WHERE ${where.join(" AND ")} ORDER BY u."createdAt" DESC LIMIT 200`,
      ...params,
    ),
    [],
  );
  const str = (v: unknown) => (typeof v === "string" && v ? v : null);
  const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : null);
  const members = rows.map((r) => ({
    id: String(r.id),
    name: String(r.name ?? ""),
    company: String(r.company ?? ""),
    email: String(r.email ?? ""),
    phone: String(r.phone ?? ""),
    joinedAt: iso(r.joined) ?? "",
    channel: ((CHANNELS as readonly string[]).includes(String(r.channel)) ? r.channel : "direct") as Channel,
    via: str(r.via),
    platform: String(r.platform ?? "website"),
    invitedBy: str(r.invited_by),
    landing: str(r.landing),
    firstSeenAt: iso(r.first_seen_at),
    referrer: str(r.host),
    campaign: str(r.campaign),
    device: str(r.device),
    browser: str(r.browser),
    os: str(r.os),
    place: str(r.place),
    signupPage: str(r.signup_page),
    hasProfile: r.has_profile === true,
    profileSlug: str(r.profile_slug),
    profileId: r.profile_id == null ? null : Number(r.profile_id),
    profileDeleted: r.profile_deleted === true && r.profile_id == null,
    tenderConnect: r.tc === true,
    verified: r.verified === true,
    tracked: r.tracked === true,
  }));
  return { members, total: members.length };
}
