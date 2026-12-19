// Admin e-mails to one company, the standard texts behind them, and the history of every contact with a company. Admin only; everyone else gets "not found".
//   GET ?templates=1                 -> {templates: {completion, verification}, placeholders}
//   GET ?history=<company id>        -> {company, entries, earlier}
//   GET ?outreach=<category>         -> {saved: {whatsapp, linkedin, email, subject, post, comment}}  (the admin's own standard outreach texts)
//   POST {action: "preview", kind, id}                         -> the standard e-mail for that company, to edit
//   POST {action: "send", kind, id, to, subject, body}         -> sends exactly that text
//   POST {action: "template_save", kind, subject, body} / {action: "template_reset", kind}
//   POST {action: "outreach_save", target, fields} / {action: "outreach_reset", target}
//   POST {action: "outreach_record", id, channel, note}        -> notes a contact made outside the website
import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, isAdminCookie } from "@/lib/admin-auth";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { AdminError, adminAudit } from "@/lib/admin-tenders";
import { SITE_URL } from "@/lib/bidcore-api";
import { historyFor, previewMail, recordOutreach, sendCompanyMail } from "@/lib/admin-mail";
import { deleteSaved, getSaved, getTemplate, saveSaved, saveTemplate } from "@/lib/admin-mail-store";
import { BODY_MAX, MAIL_KINDS, OUTREACH_FIELDS, PLACEHOLDERS, cleanBody, cleanSubject, isMailKind, outreachKey, parseOutreachSaved, type OutreachField } from "@/lib/admin-mail-core";

export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const adminOf = (req: NextRequest): string | null => (isAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value) ? "Admin" : null);
const target = (v: unknown) => (typeof v === "string" ? v.replace(/[^a-z0-9_.-]/gi, "").slice(0, 60) : "");

export async function GET(req: NextRequest) {
  if (!adminOf(req)) return json(404, { error: "Not found" });
  try {
    const sp = new URL(req.url).searchParams;
    if (sp.get("templates")) {
      const templates = Object.fromEntries(await Promise.all(MAIL_KINDS.map(async (k) => [k, await getTemplate(k)] as const)));
      return json(200, { templates, placeholders: PLACEHOLDERS });
    }
    if (sp.get("history")) return json(200, await historyFor(Number(sp.get("history"))));
    if (sp.get("outreach")) {
      const t = target(sp.get("outreach"));
      if (!t) return json(400, { error: "Unknown category." });
      return json(200, { saved: parseOutreachSaved(await getSaved(outreachKey(t))) });
    }
    return json(400, { error: "Unknown request." });
  } catch (e) {
    if (e instanceof AdminError) return json(e.status, { error: e.message, code: e.code });
    return json(503, { error: "This is not available right now." });
  }
}

export async function POST(req: NextRequest) {
  const admin = adminOf(req);
  if (!admin) return json(404, { error: "Not found" });
  if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return json(403, { error: "This request did not come from this website." });
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return json(415, { error: "JSON expected." });
  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 30000) return json(413, { error: "The request is too large." });
    body = JSON.parse(text);
  } catch {
    return json(400, { error: "The request is not valid JSON." });
  }
  try {
    const action = body.action;
    if (action === "preview") {
      if (!isMailKind(body.kind)) return json(400, { error: "Unknown e-mail." });
      return json(200, { ok: true, ...(await previewMail(body.kind, Number(body.id), "", SITE_URL)) });
    }
    if (action === "send") {
      if (!isMailKind(body.kind)) return json(400, { error: "Unknown e-mail." });
      return json(200, { ok: true, ...(await sendCompanyMail({ kind: body.kind, id: Number(body.id), to: body.to, subject: body.subject, body: body.body }, admin, SITE_URL)) });
    }
    if (action === "template_save") {
      if (!isMailKind(body.kind)) return json(400, { error: "Unknown e-mail." });
      const subject = cleanSubject(body.subject);
      const text = cleanBody(body.body);
      if (!subject || text.length < 20) return json(400, { error: "Give the standard e-mail a subject and some text." });
      if (typeof body.body === "string" && body.body.length > BODY_MAX) return json(400, { error: `The text is too long (most ${BODY_MAX} characters).` });
      await saveTemplate(body.kind, { subject, body: text }, admin);
      await adminAudit(admin, `mail_template_save_${body.kind}`, null, null, {});
      return json(200, { ok: true, template: await getTemplate(body.kind) });
    }
    if (action === "template_reset") {
      if (!isMailKind(body.kind)) return json(400, { error: "Unknown e-mail." });
      await deleteSaved(body.kind);
      await adminAudit(admin, `mail_template_reset_${body.kind}`, null, null, {});
      return json(200, { ok: true, template: await getTemplate(body.kind) });
    }
    if (action === "outreach_save" || action === "outreach_reset") {
      const t = target(body.target);
      if (!t) return json(400, { error: "Unknown category." });
      if (action === "outreach_reset") {
        await deleteSaved(outreachKey(t));
        await adminAudit(admin, "outreach_text_reset", null, null, { target: t });
        return json(200, { ok: true, saved: {} });
      }
      const given = (body.fields && typeof body.fields === "object" ? body.fields : {}) as Record<string, unknown>;
      const fields: Partial<Record<OutreachField, string>> = {};
      for (const f of OUTREACH_FIELDS) if (typeof given[f] === "string") fields[f] = (given[f] as string).replace(/\r\n?/g, "\n").trim().slice(0, 1500);
      if (!Object.keys(fields).length) return json(400, { error: "There is no text to save." });
      await saveSaved(outreachKey(t), JSON.stringify(fields), admin);
      await adminAudit(admin, "outreach_text_save", null, null, { target: t });
      return json(200, { ok: true, saved: fields });
    }
    if (action === "outreach_record") {
      await recordOutreach(Number(body.id), body.channel, body.note, admin);
      return json(200, { ok: true });
    }
    return json(400, { error: "Unknown action." });
  } catch (e) {
    if (e instanceof AdminError) return json(e.status, { error: e.message, code: e.code });
    return json(503, { error: "This could not be done right now. Please try again." });
  }
}
