// Network Intelligence step 2: the pure rules of the canonical company identity (no database, no network). Design: bidcoreai/docs/network-intelligence/PHASE1_DESIGN.md.
//
// One canonical identity = one LEGAL company. It points at the existing records (directory company, member company, registry company ...) and never copies their profile.
//  * EXACT match (can be linked automatically, reversibly): the same CIN, the same GSTIN, or the same PAN (a PAN is inside every GSTIN, so a company's several GST
//    registrations - one per state / branch - share one PAN).
//  * CANDIDATE (a person decides): the same website domain, the same name (any current, trading or former name) or a similar name. A shared domain or a similar name is
//    NEVER enough to merge: subsidiaries, group companies and joint ventures share both. Two companies that both state a CIN (or a PAN) and differ in it are different
//    legal entities and are not even candidates.

export const ATTRIBUTES = [
  "researched",
  "contacted",
  "registered",
  "profile_claimed",
  "identity_verified",
  "capabilities_verified",
  "active_network_member",
  "liaison_partner",
  "opportunity_publisher",
  "procurement_customer",
] as const;
export type Attribute = (typeof ATTRIBUTES)[number];
/** Read from the website's own records at the moment they are asked for (never typed, so they cannot drift). */
export const DERIVED_ATTRIBUTES: Attribute[] = ["registered", "profile_claimed", "identity_verified", "active_network_member"];
/** Set by Bidcore staff, each with its source and date. */
export const STORED_ATTRIBUTES: Attribute[] = ATTRIBUTES.filter((a) => !DERIVED_ATTRIBUTES.includes(a));

export const ACQUISITION_SOURCES = [
  "existing_directory",
  "automated_research",
  "linkedin_content",
  "direct_outreach",
  "liaison_referral",
  "website_registration",
  "marketplace_registration",
  "industry_association",
  "contractor_referral",
  "private_tender_invitation",
] as const;
export type AcquisitionSource = (typeof ACQUISITION_SOURCES)[number];
export const isAcquisitionSource = (s: unknown): s is AcquisitionSource => typeof s === "string" && (ACQUISITION_SOURCES as readonly string[]).includes(s);

export const SOURCE_SYSTEMS = ["directory_company", "member_company", "company", "member_listing"] as const;
export type SourceSystem = (typeof SOURCE_SYSTEMS)[number];

// ------------------------------------------------------------------ normalisers
const SUFFIXES = /\b(private|pvt|public|limited|ltd|llp|llc|inc|incorporated|corporation|corp|company|co|india|opc|and|the)\b/g;

/** "ABC Constructions Pvt. Ltd." and "A.B.C. Constructions Private Limited" -> "abcconstructions". */
export function normalizeName(name: string | null | undefined): string {
  return (name ?? "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\./g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(SUFFIXES, " ")
    .replace(/\s+/g, "")
    .trim();
}

const tokens = (name: string): Set<string> =>
  new Set(
    (name ?? "")
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/\./g, "")
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(SUFFIXES, " ")
      .split(/\s+/)
      .filter((t) => t.length > 1),
  );

/** 0..1 overlap of the words that remain after the legal suffixes are dropped. */
export function nameSimilarity(a: string, b: string): number {
  const x = tokens(a);
  const y = tokens(b);
  if (!x.size || !y.size) return 0;
  let both = 0;
  for (const t of x) if (y.has(t)) both++;
  return both / (x.size + y.size - both);
}

export const CIN_RE = /^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/;
export const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;

export const normalizeCin = (c: string | null | undefined): string | null => {
  const v = c?.trim().toUpperCase().replace(/\s+/g, "");
  return v && CIN_RE.test(v) ? v : null;
};
export const normalizeGstin = (g: string | null | undefined): string | null => {
  const v = g?.trim().toUpperCase().replace(/\s+/g, "");
  return v && GSTIN_RE.test(v) ? v : null;
};
export const normalizePan = (p: string | null | undefined): string | null => {
  const v = p?.trim().toUpperCase().replace(/\s+/g, "");
  return v && PAN_RE.test(v) ? v : null;
};
/** The PAN inside a GSTIN (characters 3-12). */
export const panOfGstin = (g: string | null | undefined): string | null => {
  const v = normalizeGstin(g);
  return v ? normalizePan(v.slice(2, 12)) : null;
};

export function domainOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const host = new URL(/^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`).hostname.toLowerCase().replace(/^www\./, "");
    return host.includes(".") ? host : null;
  } catch {
    return null;
  }
}

/** The optional CIN / GSTIN a member types on the Add company form. Empty is fine (it clears the value); a value that is not in the official format is refused, never guessed. */
export function parseMemberIdentifiers(input: { cin?: unknown; gstin?: unknown }): { cin: string | null; gstin: string | null; error?: { field: "cin" | "gstin"; message: string } } {
  const raw = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const cinRaw = raw(input.cin);
  const gstRaw = raw(input.gstin);
  const cin = cinRaw ? normalizeCin(cinRaw) : null;
  const gstin = gstRaw ? normalizeGstin(gstRaw) : null;
  if (cinRaw && !cin) return { cin: null, gstin: null, error: { field: "cin", message: "That is not a valid CIN. It has 21 characters, for example U45200TN2005PTC056789. Leave it empty if you are not sure." } };
  if (gstRaw && !gstin) return { cin: null, gstin: null, error: { field: "gstin", message: "That is not a valid GSTIN. It has 15 characters, for example 33AABCS1234F1Z5. Leave it empty if you are not sure." } };
  return { cin, gstin };
}

export const isJointVentureName = (name: string | null | undefined): boolean => /\b(jv|j\.v\.|joint venture|consortium)\b/i.test(name ?? "");

// ------------------------------------------------------------------ facts and matching
/** What is known about one company, from any source. Identifiers that are not valid are dropped, never guessed. */
export interface Facts {
  legalName: string;
  tradingName?: string | null;
  state?: string | null;
  cin?: string | null;
  gstins?: string[];
  pans?: string[];
  domain?: string | null;
}

export interface KnownIdentity {
  id: string;
  names: { name: string; kind: "legal" | "trading" | "former" }[];
  state: string | null;
  cins: string[];
  gstins: string[];
  pans: string[];
  domains: string[];
}

export type Reason = "cin" | "gstin" | "pan" | "domain" | "name" | "similar_name";
export interface ExactMatch {
  identityId: string;
  via: ("cin" | "gstin" | "pan")[];
}
export interface Candidate {
  identityId: string;
  reasons: Reason[];
  score: number; // 0..1, only to order the review queue
  warnings: ("shared_domain_may_be_a_group_company" | "joint_venture" | "name_is_a_former_name")[];
}
export interface Resolution {
  exact: ExactMatch[];
  candidates: Candidate[];
  /** exact identifiers pointing at more than one identity, or at one identity while another identifier says otherwise: a person must sort it out */
  conflicts: { identityIds: string[]; reason: string }[];
}

export function cleanFacts(f: Facts): Required<Pick<Facts, "legalName">> & { tradingName: string | null; state: string | null; cin: string | null; gstins: string[]; pans: string[]; domain: string | null } {
  const gstins = [...new Set((f.gstins ?? []).map(normalizeGstin).filter((x): x is string => !!x))];
  const pans = [...new Set([...(f.pans ?? []).map(normalizePan), ...gstins.map(panOfGstin)].filter((x): x is string => !!x))];
  return {
    legalName: (f.legalName ?? "").trim(),
    tradingName: f.tradingName?.trim() || null,
    state: f.state?.trim() || null,
    cin: normalizeCin(f.cin),
    gstins,
    pans,
    domain: domainOf(f.domain),
  };
}

/** Compares one set of facts with the known identities. Pure: the caller loads the identities. */
export function resolve(facts: Facts, known: KnownIdentity[]): Resolution {
  const f = cleanFacts(facts);
  const exact: ExactMatch[] = [];
  const candidates: Candidate[] = [];
  const conflicts: Resolution["conflicts"] = [];
  const myNames = [f.legalName, f.tradingName].filter((n): n is string => !!n);
  const myNorm = new Set(myNames.map(normalizeName).filter(Boolean));

  for (const k of known) {
    const via: ExactMatch["via"] = [];
    if (f.cin && k.cins.includes(f.cin)) via.push("cin");
    if (f.gstins.some((g) => k.gstins.includes(g))) via.push("gstin");
    if (f.pans.some((p) => k.pans.includes(p))) via.push("pan");
    // identifiers that CONTRADICT: both sides state a CIN (or a PAN) and they differ -> different legal entities
    const differentCin = !!f.cin && k.cins.length > 0 && !k.cins.includes(f.cin);
    const differentPan = f.pans.length > 0 && k.pans.length > 0 && !f.pans.some((p) => k.pans.includes(p));
    if (via.length) {
      if (differentCin) conflicts.push({ identityIds: [k.id], reason: "the PAN or GSTIN matches but the CIN differs" });
      else exact.push({ identityId: k.id, via });
      continue;
    }
    if (differentCin || differentPan) continue; // provably another legal entity: never a candidate

    const reasons: Reason[] = [];
    const warnings: Candidate["warnings"] = [];
    if (f.domain && k.domains.includes(f.domain)) {
      reasons.push("domain");
      warnings.push("shared_domain_may_be_a_group_company");
    }
    let best = 0;
    let onlyFormer = false;
    for (const n of k.names) {
      const norm = normalizeName(n.name);
      if (norm && myNorm.has(norm)) {
        if (!reasons.includes("name")) reasons.push("name");
        if (n.kind === "former") onlyFormer = true;
        else onlyFormer = false;
        best = 1;
      } else {
        for (const mine of myNames) best = Math.max(best, nameSimilarity(mine, n.name));
      }
    }
    if (!reasons.includes("name") && best >= 0.75) reasons.push("similar_name");
    if (onlyFormer) warnings.push("name_is_a_former_name");
    if (isJointVentureName(f.legalName) || k.names.some((n) => isJointVentureName(n.name))) warnings.push("joint_venture");
    if (!reasons.length) continue;
    // a shared state strengthens a name match; a domain on its own is a weak signal (groups share one)
    const sameState = !!f.state && !!k.state && f.state.toLowerCase() === k.state.toLowerCase();
    let score = (reasons.includes("name") ? 0.6 : reasons.includes("similar_name") ? 0.35 : 0) + (reasons.includes("domain") ? 0.25 : 0) + (sameState ? 0.1 : 0);
    if (warnings.includes("joint_venture")) score *= 0.5;
    candidates.push({ identityId: k.id, reasons, score: Math.min(1, Number(score.toFixed(2))), warnings });
  }
  if (exact.length > 1) {
    conflicts.push({ identityIds: exact.map((e) => e.identityId), reason: "the exact identifiers point at different identities (they may be one company: review a merge)" });
  }
  candidates.sort((a, b) => b.score - a.score);
  return { exact, candidates, conflicts };
}

// ------------------------------------------------------------------ the one public card per identity
export interface CardSource {
  directoryId: number;
  key: string; // directory_companies.key: "member:<userId>" for a registered member's own card
}

/** Of the directory cards that belong to ONE identity, the one the desktop programs show: the registered member's own card first, else the lowest id. The rest are suppressed. */
export function pickCard(cards: CardSource[]): { show: number | null; suppress: number[] } {
  if (!cards.length) return { show: null, suppress: [] };
  const sorted = [...cards].sort((a, b) => Number(b.key.startsWith("member:")) - Number(a.key.startsWith("member:")) || a.directoryId - b.directoryId);
  return { show: sorted[0].directoryId, suppress: sorted.slice(1).map((c) => c.directoryId) };
}
