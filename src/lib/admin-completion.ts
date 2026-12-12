// Admin: how complete each company's profile is, and e-mails asking a company to finish it (or inviting a new company to Tender Connect). Every send is written to the admin audit
// and remembered, so a company is not asked again within REQUEST_GAP_DAYS. An address that asked for no more e-mails (invite_optout) is never written to.
import "server-only";
import { db } from "@/lib/db";
import { ensureSchema } from "@/lib/schema-version";
import { ensureTables } from "@/lib/directory";
import { AdminError, adminAudit } from "@/lib/admin-tenders";
import { sendMail } from "@/lib/mail";
import { inviteLink, parseInviteEmails, cleanNote } from "@/lib/invite-core";
import { emailHash, optOutToken } from "@/lib/invite-hash";
import { withSrc } from "@/lib/acquisition-core";
import { completion, REQUESTS_PER_SEND, REQUEST_GAP_DAYS, type Completion, type Tip } from "@/lib/profile-completion-core";
import { compareCompanies, matchesCompany, type CompanyFilter } from "@/lib/admin-companies-core";

const secret = () => process.env.SESSION_SECRET || "bidcore";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS profile_requests (
     company_key  TEXT PRIMARY KEY,
     last_sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     times        INTEGER NOT NULL DEFAULT 1
   )`,
  `CREATE TABLE IF NOT EXISTS invite_optout (email_hash TEXT PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT now())`,
];
async function ensure() {
  await ensureTables();
  await ensureSchema("admin_completion", SCHEMA);
}

interface Row {
  id: number;
  key: string;
  slug: string;
  name: string;
  type: string;
  city: string;
  state: string | null;
  pincode: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  website: string | null;
  contact_name: string | null;
  trades: string[] | null;
  listed: boolean;
  verified: boolean;
  logo_id: string | null;
  cover_id: string | null;
  summary: string | null;
  keywords: string[] | null;
  business: boolean;
  products: bigint;
  tender_hidden: boolean;
  member_email: string | null;
  last_sent_at: Date | null;
  times: number | null;
}

const SELECT = `
  SELECT d.id, d.key, d.slug, d.name, d.type, d.tender_hidden, d.city, d.state, d.pincode, d.phone, d.email, d.address, d.website, d.contact_name, d.trades, d.listed,
         (d.admin_verified_at IS NOT NULL) AS verified, e.logo_id, e.cover_id, e.summary, e.keywords,
         (e.established IS NOT NULL OR COALESCE(e.employees, '') <> '' OR COALESCE(e.turnover, '') <> '' OR COALESCE(e.gstin, '') <> '' OR COALESCE(e.udyam, '') <> '') AS business,
         (SELECT COUNT(*) FROM company_products p WHERE p.company_key = d.key) AS products,
         m.email AS member_email, r.last_sent_at, r.times
    FROM directory_companies d
    LEFT JOIN company_extras e ON e.company_key = d.key
    LEFT JOIN users m ON d.key = 'member:' || m.id
    LEFT JOIN profile_requests r ON r.company_key = d.key`;

const measure = (r: Row): Completion =>
  completion({
    logo: !!r.logo_id,
    cover: !!r.cover_id,
    summary: r.summary,
    phone: r.phone,
    email: r.email ?? r.member_email,
    address: r.address,
    website: r.website,
    contactName: r.contact_name,
    trades: r.trades?.length ?? 0,
    keywords: r.keywords?.length ?? 0,
    state: r.state,
    pincode: r.pincode,
    businessDetails: !!r.business,
    products: Number(r.products),
  });

export interface CompletionRow {
  id: number;
  slug: string;
  name: string;
  type: string;
  city: string;
  state: string | null;
  member: boolean;
  verified: boolean;
  listed: boolean;
  hasEmail: boolean;
  percent: number;
  missing: string[];
  tips: Tip[]; // how to improve the profile, the biggest gain first
  logo: boolean;
  products: number;
  tenderHidden: boolean;
  askedAt: string | null;
  askedTimes: number;
}

export interface CompletionReport {
  rows: CompletionRow[];
  total: number; // companies matching the search and filter
  all: number; // all companies
  average: number; // average completion over all companies
  bands: { complete: number; high: number; mid: number; low: number }; // 100, 70-99, 40-69, below 40
}

/** The completion of some companies (by id), for the admin company lists. */
export interface CompletionOf {
  percent: number;
  missing: string[];
  tips: Tip[];
  logo: boolean; // a logo is uploaded
  products: number; // products and services listed
  askedAt: string | null; // when the last request to complete was e-mailed
  askedTimes: number;
}
export async function completionFor(ids: number[]): Promise<Map<number, CompletionOf>> {
  const out = new Map<number, CompletionOf>();
  if (!ids.length) return out;
  await ensure();
  for (const r of await db.$queryRawUnsafe<Row[]>(`${SELECT} WHERE d.id = ANY($1::int[])`, ids)) {
    const c = measure(r);
    out.set(r.id, { percent: c.percent, missing: c.missing.map((m) => m.label), tips: c.tips, logo: !!r.logo_id, products: Number(r.products), askedAt: r.last_sent_at ? r.last_sent_at.toISOString() : null, askedTimes: r.times ?? 0 });
  }
  return out;
}

/** `below`: only profiles under this percentage (101 = every company). With the usual company filter; the default order is from the least complete, "complete" puts the most complete first. */
export async function completionReport(f: CompanyFilter, below: number, order: "least" | "most" | "filter" = "least"): Promise<CompletionReport> {
  await ensure();
  const rows = await db.$queryRawUnsafe<Row[]>(`${SELECT} ORDER BY d.id DESC LIMIT 20000`);
  const measured = rows.map((r) => ({ r, c: measure(r) }));
  const bands = { complete: 0, high: 0, mid: 0, low: 0 };
  let sum = 0;
  for (const { c } of measured) {
    sum += c.percent;
    if (c.percent === 100) bands.complete++;
    else if (c.percent >= 70) bands.high++;
    else if (c.percent >= 40) bands.mid++;
    else bands.low++;
  }
  const cap = Math.min(Math.max(Math.round(below) || 100, 1), 101);
  const picked = measured
    .filter(({ r, c }) => c.percent < cap && matchesCompany(r, f))
    .sort((a, b) => (order === "filter" ? compareCompanies(a.r, b.r, f.sort) : order === "most" ? b.c.percent - a.c.percent : a.c.percent - b.c.percent) || a.r.name.localeCompare(b.r.name));
  return {
    rows: picked.slice(0, 200).map(({ r, c }) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      type: r.type,
      city: r.city,
      state: r.state,
      member: r.key.startsWith("member:"),
      verified: r.verified,
      listed: r.listed,
      hasEmail: !!(r.member_email ?? r.email),
      percent: c.percent,
      missing: c.missing.map((m) => m.label),
      tips: c.tips,
      logo: !!r.logo_id,
      products: Number(r.products),
      tenderHidden: r.tender_hidden,
      askedAt: r.last_sent_at ? r.last_sent_at.toISOString() : null,
      askedTimes: r.times ?? 0,
    })),
    total: picked.length,
    all: rows.length,
    average: rows.length ? Math.round(sum / rows.length) : 0,
    bands,
  };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export interface RequestResult {
  sent: { id: number; name: string }[];
  skipped: { id: number; name: string; why: string }[];
}

/** E-mails each chosen company (its member's address, or the directory address) the list of what is missing from its profile, with a link to finish it. */
export async function requestCompletion(ids: number[], note: string, admin: string, site: string): Promise<RequestResult> {
  await ensure();
  const list = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))];
  if (list.length === 0) throw new AdminError(400, "NO_COMPANY", "Choose at least one company.");
  if (list.length > REQUESTS_PER_SEND) throw new AdminError(400, "TOO_MANY", `Ask up to ${REQUESTS_PER_SEND} companies at a time.`);
  const rows = await db.$queryRawUnsafe<Row[]>(`${SELECT} WHERE d.id = ANY($1::int[])`, list);
  const out: RequestResult = { sent: [], skipped: [] };
  const cleanedNote = cleanNote(note);
  for (const r of rows) {
    const skip = (why: string) => out.skipped.push({ id: r.id, name: r.name, why });
    const to = (r.member_email ?? r.email ?? "").trim().toLowerCase();
    const c = measure(r);
    if (!to) { skip("no e-mail address on file"); continue; }
    if (c.percent === 100) { skip("profile is already complete"); continue; }
    if (r.last_sent_at && Date.now() - r.last_sent_at.getTime() < REQUEST_GAP_DAYS * 24 * 60 * 60 * 1000) { skip(`asked in the last ${REQUEST_GAP_DAYS} days`); continue; }
    const hash = emailHash(to, secret());
    if ((await db.$queryRawUnsafe<unknown[]>(`SELECT 1 FROM invite_optout WHERE email_hash = $1`, hash)).length) { skip("asked not to receive these e-mails"); continue; }
    const isMember = r.key.startsWith("member:");
    const link = withSrc(isMember ? `${site}/add-company` : inviteLink(site, null), "email", "admin");
    const stop = `${site}/invite-stop?e=${encodeURIComponent(to)}&t=${optOutToken(to, secret())}`;
    const lines = c.tips.map((t) => `${t.tip} (+${t.gain}%)`);
    const intro = isMember
      ? `Your company profile on Bidcore is ${c.percent}% complete. Companies with a complete profile are found, trusted and invited to bid far more often.`
      : `${r.name} is listed on Bidcore, the contractor network behind Tender Connect, and its profile is ${c.percent}% complete. Create your free account to claim and complete it, so builders and developers can find and invite you.`;
    const text = `${intro}\n\nHow to improve your profile:\n${lines.map((l) => `- ${l}`).join("\n")}\n${cleanedNote ? `\n${cleanedNote}\n` : ""}\n${isMember ? "Complete your profile" : "Claim and complete your profile"}: ${link}\n\nNo more e-mails like this: ${stop}`;
    try {
      await sendMail({
        to,
        subject: `Complete your Bidcore profile (${c.percent}% done)`,
        text,
        html: `<p>${esc(intro)}</p><p><strong>How to improve your profile</strong></p><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>${cleanedNote ? `<p>${esc(cleanedNote)}</p>` : ""}` +
          `<p><a href="${esc(link)}" style="display:inline-block;background:#000;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:600">${isMember ? "Complete your profile" : "Claim and complete your profile"}</a></p>` +
          `<p style="color:#64748b;font-size:12px"><a href="${esc(stop)}">I do not want e-mails like this</a></p>`,
      });
      await db.$executeRawUnsafe(
        `INSERT INTO profile_requests (company_key) VALUES ($1) ON CONFLICT (company_key) DO UPDATE SET last_sent_at = now(), times = profile_requests.times + 1`,
        r.key,
      );
      out.sent.push({ id: r.id, name: r.name });
    } catch {
      skip("the e-mail could not be sent");
    }
  }
  for (const id of list) if (!rows.some((r) => r.id === id)) out.skipped.push({ id, name: "", why: "no such company" });
  await adminAudit(admin, "profile_completion_request", null, null, { sent: out.sent.map((s) => s.id), skipped: out.skipped.length });
  return out;
}

/** The admin invites people to create a profile on Tender Connect, in Bidcore's name (not a member's). */
export async function adminInvite(raw: unknown, note: string, admin: string, site: string): Promise<{ sent: string[]; skipped: { text: string; why: string }[] }> {
  await ensure();
  const parsed = parseInviteEmails(raw, "");
  if (parsed.emails.length === 0) throw new AdminError(400, "NO_EMAIL", "Type at least one company e-mail address.");
  if (parsed.emails.length > REQUESTS_PER_SEND * 2) throw new AdminError(400, "TOO_MANY", `Invite up to ${REQUESTS_PER_SEND * 2} addresses at a time.`);
  const link = withSrc(inviteLink(site, null), "email", "admin");
  const n = cleanNote(note);
  const sent: string[] = [];
  const skipped = [...parsed.skipped];
  for (const to of parsed.emails) {
    const hash = emailHash(to, secret());
    if ((await db.$queryRawUnsafe<unknown[]>(`SELECT 1 FROM invite_optout WHERE email_hash = $1`, hash)).length) {
      skipped.push({ text: to, why: "has asked not to receive these e-mails" });
      continue;
    }
    const stop = `${site}/invite-stop?e=${encodeURIComponent(to)}&t=${optOutToken(to, secret())}`;
    const body = `Bidcore invites your company to Tender Connect.\n${n ? `\n${n}\n` : ""}\nCreate your free company profile to be found by builders and developers and to receive tender invitations and quotation requests: ${link}`;
    try {
      await sendMail({
        to,
        subject: "Create your free company profile on Bidcore Tender Connect",
        text: `${body}\n\nNo more e-mails like this: ${stop}`,
        html: `<p>${esc(body).replace(/\n/g, "<br>")}</p><p><a href="${esc(link)}" style="display:inline-block;background:#000;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:600">Create your free profile</a></p><p style="color:#64748b;font-size:12px"><a href="${esc(stop)}">I do not want e-mails like this</a></p>`,
      });
      sent.push(to);
      await db.$executeRawUnsafe(`INSERT INTO invite_emails (inviter_id, email_hash) VALUES ('admin', $1)`, hash).catch(() => undefined); // counted on the acquisition dashboard
    } catch {
      skipped.push({ text: to, why: "the e-mail could not be sent" });
    }
  }
  await adminAudit(admin, "admin_invite", null, null, { sent: sent.length, skipped: skipped.length });
  return { sent, skipped };
}

/** A member's own profile: how complete it is and what to do next (for the member's own page, not the admin). Null when the member has no company profile yet. */
export async function tipsForMember(userId: string): Promise<{ percent: number; tips: Tip[] } | null> {
  await ensure();
  const r = (await db.$queryRawUnsafe<Row[]>(`${SELECT} WHERE d.key = $1`, `member:${userId}`))[0];
  if (!r) return null;
  const c = measure(r);
  return { percent: c.percent, tips: c.tips };
}
