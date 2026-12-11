// An enquiry a signed-in member sends from a company's page: the pure rules and the e-mail text (no database, no network), so they can be unit-tested.

export const ENQUIRIES_PER_MEMBER_PER_DAY = 10;
export const ENQUIRIES_PER_PAIR_PER_DAY = 3; // one member to one company
export const ENQUIRIES_PER_COMPANY_PER_DAY = 25; // so that many accounts cannot flood one inbox

export interface EnquiryInput {
  slug: string;
  product_id: number | null;
  quantity: string | null;
  message: string;
}

export function parseEnquiry(b: Record<string, unknown>): { ok: true; value: EnquiryInput } | { ok: false; field: string; message: string } {
  const slug = typeof b.slug === "string" ? b.slug.trim().slice(0, 200) : "";
  if (!slug) return { ok: false, field: "slug", message: "Choose a company." };
  const message = typeof b.message === "string" ? b.message.trim().slice(0, 1000) : "";
  if (message.length < 10) return { ok: false, field: "message", message: "Write what you need in a sentence or two." };
  const id = Number(b.product_id);
  const quantity = typeof b.quantity === "string" ? b.quantity.replace(/\s+/g, " ").trim().slice(0, 60) || null : null;
  return { ok: true, value: { slug, product_id: Number.isInteger(id) && id > 0 ? id : null, quantity, message } };
}

export interface EnquiryMail {
  company: string;
  profileUrl: string;
  product: string | null; // name and listed rate
  quantity: string | null;
  message: string;
  from: { name: string; companyName: string | null; email: string; phone: string | null };
}

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

export function enquiryMail(m: EnquiryMail): { subject: string; text: string; html: string } {
  const rows: [string, string | null][] = [
    ["Product or service", m.product],
    ["Quantity or area", m.quantity],
    ["From", oneLine([m.from.name, m.from.companyName].filter(Boolean).join(", "))],
    ["Email", m.from.email],
    ["Phone", m.from.phone],
  ];
  const shown = rows.filter((r): r is [string, string] => Boolean(r[1]));
  const intro = `A signed-in Bidcore member sent ${m.company} an enquiry from your company page.`;
  const reply = "To send your quote or answer, reply to this email. It goes to the person who asked.";
  const why = `You receive this because ${m.company} is listed on Bidcore.in: ${m.profileUrl}. To change or remove the listing, write to info@bidcore.in. Check who you are dealing with before you send money or documents.`;
  return {
    subject: oneLine(`New enquiry for ${m.company}${m.product ? `: ${m.product}` : ""}`).slice(0, 200),
    text: [intro, "", ...shown.map(([k, v]) => `${k}: ${v}`), "", "Message:", m.message, "", reply, "", why].join("\n"),
    html: `<div style="font-family:Arial,sans-serif;font-size:14px;color:#171a20"><p>${escape(intro)}</p><table style="border-collapse:collapse">${shown
      .map(([k, v]) => `<tr><td style="padding:2px 12px 2px 0;color:#64748b">${escape(k)}</td><td style="padding:2px 0">${escape(v)}</td></tr>`)
      .join("")}</table><p style="white-space:pre-wrap;border-left:3px solid #e2e8f0;padding-left:12px">${escape(m.message)}</p><p><b>${escape(reply)}</b></p><p style="font-size:12px;color:#64748b">${escape(why)}</p></div>`,
  };
}
