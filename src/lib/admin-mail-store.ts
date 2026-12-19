// Where the admin's standard e-mails are kept (so an edit lasts) and where every e-mail or outreach to a company is written (the company's history). Two small tables, created on
// first use (ensureSchema), both only ever read or written from the admin screens.
import "server-only";
import { db } from "@/lib/db";
import { ensureSchema } from "@/lib/schema-version";
import { DEFAULT_TEMPLATES, type MailKind, type MailTemplate } from "@/lib/admin-mail-core";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS admin_mail_templates (
     key        TEXT PRIMARY KEY,
     subject    TEXT NOT NULL DEFAULT '',
     body       TEXT NOT NULL,
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     updated_by TEXT
   )`,
  `CREATE TABLE IF NOT EXISTS admin_mail_log (
     id          BIGSERIAL PRIMARY KEY,
     at          TIMESTAMPTZ NOT NULL DEFAULT now(),
     company_key TEXT NOT NULL,
     company_id  INTEGER,
     kind        TEXT NOT NULL,
     channel     TEXT,
     to_email    TEXT,
     subject     TEXT,
     body        TEXT,
     via         TEXT NOT NULL DEFAULT 'individual',
     sent_by     TEXT NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS admin_mail_log_company ON admin_mail_log (company_key, at DESC)`,
];
export const ensureMailTables = () => ensureSchema("admin_mail", SCHEMA);

interface TemplateRow {
  subject: string;
  body: string;
  updated_at: Date;
}

/** The standard e-mail of a kind: the one the admin saved, else the built-in text. */
export async function getTemplate(kind: MailKind): Promise<MailTemplate & { custom: boolean; updatedAt: string | null }> {
  await ensureMailTables();
  const r = (await db.$queryRawUnsafe<TemplateRow[]>(`SELECT subject, body, updated_at FROM admin_mail_templates WHERE key = $1`, kind))[0];
  if (!r) return { ...DEFAULT_TEMPLATES[kind], custom: false, updatedAt: null };
  return { subject: r.subject, body: r.body, custom: true, updatedAt: r.updated_at.toISOString() };
}

export async function saveTemplate(kind: MailKind, t: MailTemplate, admin: string): Promise<void> {
  await ensureMailTables();
  await db.$executeRawUnsafe(
    `INSERT INTO admin_mail_templates (key, subject, body, updated_by) VALUES ($1, $2, $3, $4)
     ON CONFLICT (key) DO UPDATE SET subject = EXCLUDED.subject, body = EXCLUDED.body, updated_at = now(), updated_by = EXCLUDED.updated_by`,
    kind,
    t.subject,
    t.body,
    admin,
  );
}

/** A saved text stored under any key (the outreach messages use it): its body, or null when none is saved. */
export async function getSaved(key: string): Promise<string | null> {
  await ensureMailTables();
  const r = (await db.$queryRawUnsafe<{ body: string }[]>(`SELECT body FROM admin_mail_templates WHERE key = $1`, key))[0];
  return r ? r.body : null;
}
export const saveSaved = async (key: string, body: string, admin: string) => saveTemplate(key as MailKind, { subject: "", body }, admin);
export async function deleteSaved(key: string): Promise<void> {
  await ensureMailTables();
  await db.$executeRawUnsafe(`DELETE FROM admin_mail_templates WHERE key = $1`, key);
}

export interface LogInput {
  companyKey: string;
  companyId: number | null;
  kind: "completion" | "verification" | "outreach";
  channel?: string | null;
  to?: string | null;
  subject?: string | null;
  body?: string | null;
  via: "individual" | "bulk" | "manual";
  by: string;
}
export async function logMail(l: LogInput): Promise<void> {
  await ensureMailTables();
  await db.$executeRawUnsafe(
    `INSERT INTO admin_mail_log (company_key, company_id, kind, channel, to_email, subject, body, via, sent_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    l.companyKey,
    l.companyId,
    l.kind,
    l.channel ?? null,
    l.to ?? null,
    l.subject ?? null,
    l.body ?? null,
    l.via,
    l.by,
  );
}

export interface HistoryEntry {
  id: string;
  at: string;
  kind: "completion" | "verification" | "outreach";
  channel: string | null;
  to: string | null;
  subject: string | null;
  body: string | null;
  via: string;
  by: string;
}
export async function historyOf(companyKey: string): Promise<{ entries: HistoryEntry[]; earlier: { times: number; lastAt: string } | null }> {
  await ensureMailTables();
  const rows = await db.$queryRawUnsafe<{ id: bigint; at: Date; kind: HistoryEntry["kind"]; channel: string | null; to_email: string | null; subject: string | null; body: string | null; via: string; sent_by: string }[]>(
    `SELECT id, at, kind, channel, to_email, subject, body, via, sent_by FROM admin_mail_log WHERE company_key = $1 ORDER BY at DESC, id DESC LIMIT 200`,
    companyKey,
  );
  const entries = rows.map((r) => ({ id: String(r.id), at: r.at.toISOString(), kind: r.kind, channel: r.channel, to: r.to_email, subject: r.subject, body: r.body, via: r.via, by: r.sent_by }));
  // requests e-mailed before the history was kept are only counted in profile_requests
  let earlier: { times: number; lastAt: string } | null = null;
  try {
    const pr = (await db.$queryRawUnsafe<{ times: number; last_sent_at: Date }[]>(`SELECT times, last_sent_at FROM profile_requests WHERE company_key = $1`, companyKey))[0];
    const logged = entries.filter((e) => e.kind === "completion").length;
    if (pr && pr.times > logged) earlier = { times: pr.times - logged, lastAt: pr.last_sent_at.toISOString() };
  } catch {
    /* the table appears with the first request to complete a profile */
  }
  return { entries, earlier };
}

export async function counts(companyKeys: string[]): Promise<Record<string, number>> {
  if (!companyKeys.length) return {};
  await ensureMailTables();
  const rows = await db.$queryRawUnsafe<{ company_key: string; n: bigint }[]>(`SELECT company_key, COUNT(*) AS n FROM admin_mail_log WHERE company_key = ANY($1::text[]) GROUP BY 1`, companyKeys);
  return Object.fromEntries(rows.map((r) => [r.company_key, Number(r.n)]));
}
