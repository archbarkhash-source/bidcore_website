import { formatDate, formatValue, timeLabel, type Tender } from "@/lib/bidcore-api";

// The facts of one tender, grouped as the NHAI and state e-procurement notices group them. Used by the public tender page and by the admin form's preview, so what the admin
// previews is what the public sees. No database, no React.

export interface Fact {
  label: string;
  value: string;
  strong?: boolean;
}
export interface FactGroup {
  title: string;
  facts: Fact[];
}

/** An exact rupee amount in lakh / crore grouping: ₹ 2,88,119. */
export const rupeesFull = (n: number | string | null | undefined): string | null => {
  if (n === null || n === undefined || n === "") return null;
  const v = Number(n);
  return Number.isFinite(v) ? `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 2 })}` : null;
};

const str = (v: unknown): string | null => (typeof v === "string" ? v.trim() || null : typeof v === "number" ? String(v) : null);

export function tenderFacts(t: Tender): FactGroup[] {
  const m = t.more ?? {};
  const when = (date: unknown, time?: unknown): string | null => {
    const d = str(date);
    if (!d) return null;
    const tm = str(time);
    return `${formatDate(d)}${tm ? `, ${timeLabel(tm)} IST` : ""}`;
  };
  const yesNo = (v: unknown) => (v === "yes" ? "Yes" : v === "no" ? "No" : null);
  const rows = (list: [string, string | null | undefined, boolean?][]): Fact[] => list.filter((r): r is [string, string, boolean?] => !!r[1]).map(([label, value, strong]) => ({ label, value, strong }));
  const portal = !!(t.etender_url || t.official_url);
  const bidSecurity = [rupeesFull(m.bid_security_amount), t.bid_security].filter(Boolean).join(" · ") || null;
  const where = [m.work_location, t.location, m.district, m.pincode, m.country].map(str).filter(Boolean);

  const groups: FactGroup[] = [
    {
      title: "Tender details",
      facts: rows([
        ["Tender ID", str(m.tender_id)],
        ["Reference", t.reference_no],
        ["Tender type", str(m.procurement_type)],
        ["Tender category", str(m.tender_category)],
        ["Type of contract", str(m.contract_type)],
        ["Opportunity type", str(m.opportunity_type)],
        ["Work category", t.category],
        ["Estimated value", formatValue(t.value_inr)],
        ["Completion period", str(m.completion_period)],
        ["Bid validity", m.bid_validity_days ? `${m.bid_validity_days} days` : null],
        ["Number of covers", m.number_of_covers ? String(m.number_of_covers) : null],
        ["Cover type", str(m.cover_type)],
      ]),
    },
    {
      title: "Organisation",
      facts: rows([
        ["Issued by", t.organization],
        ["Organisation chain", str(m.organisation_chain)],
        ["Department", str(m.department)],
        ["Inviting authority", str(m.inviting_authority_name)],
        ["Authority address", str(m.inviting_authority_address)],
      ]),
    },
    {
      title: "Location",
      facts: rows([["Location", where.length ? [...new Set(where)].join(", ") : null]]),
    },
    {
      title: "Tender fee, EMD and bid security",
      facts: rows([
        ["Tender fee", rupeesFull(m.tender_fee)],
        ["EMD", rupeesFull(m.emd_amount)],
        ["EMD exemption allowed", yesNo(m.emd_exemption)],
        ["Bid security", bidSecurity],
        ["Security form", str(m.bid_security_form)],
        ["Performance security", rupeesFull(m.performance_security)],
        ["Payment mode", str(m.payment_mode)],
      ]),
    },
    {
      title: "Critical dates",
      facts: rows([
        ["Published by issuer", when(t.issuer_published_date)],
        [t.issuer_published_date ? "Published on Bidcore" : "Published", when(t.published_at)],
        ["Documents available from", when(m.doc_download_start, m.doc_download_start_time)],
        ["Documents available until", when(m.doc_download_end, m.doc_download_end_time)],
        ["Clarifications from", when(m.clarification_start, m.clarification_start_time)],
        ["Clarifications by", when(t.clarification_deadline)],
        ["Pre-bid meeting", when(t.site_visit_date, m.site_visit_time)],
        ["Pre-bid meeting venue", str(m.pre_bid_venue)],
        ["Bid submission starts", when(m.bid_submission_start, m.bid_submission_start_time)],
        ["Bid opening", when(t.online_bid_date, t.opening_time)],
        ["Offline bid submission", when(t.offline_bid_date)],
        [portal ? "Bid submission deadline" : "Quotation deadline", when(t.closing_date, t.closing_time) ?? formatDate(t.closing_date), true],
      ]),
    },
  ];
  return groups.filter((g) => g.facts.length > 0);
}
