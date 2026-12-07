// Is a tender a government tender or a private business-to-business requirement? Used by the homepage badge and the filter on /tenders. The type chosen in the tender
// admin (detail.tender_type) always wins. Without one, this only answers when there is evidence, and otherwise says nothing:
//   - "government": the e-tender or official link is on a government domain, or the issuer's name is plainly a public body.
//   - "private": published by a company from the BidcoreAI software (not typed in by the website admin) and not matching the above.
export type OpportunityKind = "private" | "government" | null;

const GOV_HOST = /(^|\.)(gov\.in|nic\.in)$/i;
const PRIVATE_NAME = /\b(pvt|private|llp)\b/i;
const PUBLIC_BODY =
  /\b(government|govt|ministry|department|municipal|mahanagar|nagar (nigam|palika|parishad)|zill?a parishad|gram panchayat|public works|pwd|cpwd|nhai|nhidcl|msrdc|mmrda|cidco|state road development|development authority|indian railways)\b/i;

function onGovernmentDomain(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    return GOV_HOST.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

export function opportunityKind(t: { sourceKey: string; organization: string | null; etenderUrl?: string | null; officialUrl?: string | null; declared?: string | null }): OpportunityKind {
  if (t.declared === "government" || t.declared === "private") return t.declared;
  if (onGovernmentDomain(t.etenderUrl) || onGovernmentDomain(t.officialUrl)) return "government";
  const name = t.organization ?? "";
  if (PUBLIC_BODY.test(name) && !PRIVATE_NAME.test(name)) return "government";
  return t.sourceKey.startsWith("admin:") ? null : "private";
}

/** Private requirements first, government tenders last; the given order (newest first) is kept within each group. */
export function privateFirst<T extends { kind: OpportunityKind }>(list: T[]): T[] {
  const rank = (k: OpportunityKind) => (k === "private" ? 0 : k === null ? 1 : 2);
  return list.map((x, i) => [x, i] as const).sort((a, b) => rank(a[0].kind) - rank(b[0].kind) || a[1] - b[1]).map(([x]) => x);
}
