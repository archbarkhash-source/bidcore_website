// Acquisition: where new members and company profiles come from. A new member's channel is stored once, at sign-up (signup_sources); the admin dashboard counts members, company
// profiles and Tender Connect accounts by period and channel. Days are Indian days (Asia/Kolkata). Tables are created on first use (not in prisma/schema.prisma on purpose).
import "server-only";
import { db } from "@/lib/db";
import { ensureTables } from "@/lib/directory";
import { ensureSoftwareTables } from "@/lib/software-gateway";
import { completionReport } from "@/lib/admin-completion";
import { NO_FILTER } from "@/lib/admin-companies-core";
import { CHANNELS, channelOf, hasSignal, type Attribution, type Channel } from "@/lib/acquisition-core";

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
  `CREATE TABLE IF NOT EXISTS invite_emails (id SERIAL PRIMARY KEY, inviter_id TEXT NOT NULL, email_hash TEXT NOT NULL, sent_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS invite_joins (user_id TEXT PRIMARY KEY, code TEXT NOT NULL, inviter_id TEXT NOT NULL, joined_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS profile_requests (company_key TEXT PRIMARY KEY, last_sent_at TIMESTAMPTZ NOT NULL DEFAULT now(), times INTEGER NOT NULL DEFAULT 1)`,
];
let ready = false;
async function ensure() {
  await ensureTables();
  if (ready) return;
  for (const sql of SCHEMA) await db.$executeRawUnsafe(sql);
  // companies that were added before they had a date: a member's company is dated by the member's sign-up (the closest record there is)
  await db.$executeRawUnsafe(`UPDATE directory_companies d SET created_at = u."createdAt" FROM users u WHERE d.key = 'member:' || u.id AND d.created_at IS NULL`);
  ready = true;
}

/** A new member: remember how they arrived. `platform` is "tender_connect" when they signed up for Tender Connect, else "website". Never fails the sign-up. */
export async function recordSignup(userId: string, a: Attribution, platform: "website" | "tender_connect"): Promise<void> {
  try {
    await ensure();
    await db.$executeRawUnsafe(
      `INSERT INTO signup_sources (user_id, channel, via, ref, host, platform) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (user_id) DO NOTHING`,
      userId,
      hasSignal(a) ? channelOf(a) : "direct",
      a.via || null,
      a.ref || null,
      a.host || null,
      platform,
    );
  } catch {
    /* the dashboard is a convenience; the sign-up goes on */
  }
}

export type Period = 1 | 7 | 30 | 0; // days counting today; 0 = all time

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
  daily: { day: string; signups: number; profiles: number; tenderConnect: number }[];
  recent: { name: string; company: string; at: string; channel: Channel; platform: string; via: string | null; hasProfile: boolean }[];
}

const START = (n: Period) => (n === 0 ? `'epoch'::timestamptz` : `(date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') - interval '${n - 1} days') AT TIME ZONE 'Asia/Kolkata'`);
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
         FROM users u LEFT JOIN signup_sources sr ON sr.user_id = u.id WHERE u."createdAt" >= ${s} GROUP BY 1`,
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
      `SELECT (SELECT COUNT(*) FROM users WHERE "tenderTrialStartedAt" >= ${s}) AS trials,
              (SELECT COUNT(*) FROM invite_emails WHERE sent_at >= ${s}) AS invites,
              (SELECT COUNT(*) FROM invite_joins WHERE joined_at >= ${s}) AS joined,
              (SELECT COUNT(*) FROM profile_requests WHERE last_sent_at >= ${s}) AS requests,
              (SELECT COUNT(*) FROM users) AS members,
              (SELECT COUNT(*) FROM directory_companies WHERE key LIKE 'member:%' AND listed) AS with_profile,
              (SELECT COUNT(*) FROM directory_companies WHERE listed) AS companies,
              (SELECT COUNT(*) FROM directory_companies WHERE admin_verified_at IS NOT NULL) AS verified`,
    ),
    q<{ day: string; signups: bigint; profiles: bigint; tc: bigint }>(
      `WITH days AS (SELECT generate_series((now() AT TIME ZONE 'Asia/Kolkata')::date - 13, (now() AT TIME ZONE 'Asia/Kolkata')::date, interval '1 day')::date AS d)
       SELECT to_char(d, 'YYYY-MM-DD') AS day,
              (SELECT COUNT(*) FROM users WHERE (("createdAt" AT TIME ZONE 'Asia/Kolkata')::date) = d) AS signups,
              (SELECT COUNT(*) FROM directory_companies WHERE ((created_at AT TIME ZONE 'Asia/Kolkata')::date) = d) AS profiles,
              (SELECT COUNT(*) FROM tc_accounts WHERE ((created_at AT TIME ZONE 'Asia/Kolkata')::date) = d) AS tc
         FROM days ORDER BY d`,
    ),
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
    daily: daily.map((d) => ({ day: d.day, signups: num(d.signups), profiles: num(d.profiles), tenderConnect: num(d.tc) })),
    recent: recent.map((r) => ({ name: r.name, company: r.company, at: r.at.toISOString(), channel: known(r.channel ?? "direct"), platform: r.platform ?? "website", via: r.via, hasProfile: r.has })),
  };
}
