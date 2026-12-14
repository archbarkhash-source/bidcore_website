// Contractor Match Intelligence (algorithm cmi-1): pure rules, no database, no network, no AI. The same input, weights and version always give the same ranking.
// A Python twin (bidcoreai/backend/contractor_match.py) follows these rules line by line and is checked against the same fixtures (scripts/contractor-match.fixtures.json).
//
// Set theory: every requirement defines a set of contractors (A trade, B place, C experience, D capacity, E financial, F licences, G verification, I availability).
//   intersection  = contractors who satisfy all the mandatory sets      union     = alternative routes ("any of these")
//   complement    = confirmed failures leave the eligible group         difference = Required - Confirmed = the qualification gaps
//   Jaccard |R∩C|/|R∪C| and the symmetric difference are shown as secondary measures; Requirement Coverage |R∩C|/|R| is what the score uses, so a company is never
//   ranked lower for doing MORE than was asked.
import { TAXONOMY } from "@/lib/contractor-taxonomy";

export const ALGORITHM_VERSION = "cmi-1";

export type Level = "mandatory" | "preferred" | "optional";
export type Criterion = "trade" | "experience" | "geography" | "capacity" | "financial" | "verification" | "certifications" | "availability";
export type Status = "met" | "partial" | "unknown" | "failed";
export type Group = "eligible" | "potential" | "not_eligible";

export const CRITERIA: Criterion[] = ["trade", "experience", "geography", "capacity", "financial", "verification", "certifications", "availability"];
export const DEFAULT_WEIGHTS: Record<Criterion, number> = { trade: 25, experience: 20, geography: 15, capacity: 15, financial: 10, verification: 5, certifications: 5, availability: 5 };
export const LABELS: Record<Criterion, string> = {
  trade: "Trade and scope of work",
  experience: "Relevant project experience",
  geography: "Geographical coverage",
  capacity: "Project execution capacity",
  financial: "Financial qualification",
  verification: "Verification",
  certifications: "Licences and certifications",
  availability: "Availability",
};
/** A criterion marked Optional counts for half of its weight; Preferred and Mandatory count in full. */
const OPTIONAL_FACTOR = 0.5;
/** A similarity at or above this is a confirmed match. */
const MET = 0.75;

export interface Req<T> { level?: Level; mode?: "all" | "any"; value: T }
export interface Place { state?: string | null; city?: string | null }
export interface MatchRequest {
  trade?: { terms: string[]; mode?: "all" | "any"; level?: Level };
  experience?: { terms: string[]; mode?: "all" | "any"; level?: Level; min_projects?: number };
  geography?: { places: Place[]; level?: Level };
  capacity?: { min_project_value_cr: number; level?: Level };
  financial?: { min_turnover_cr: number; level?: Level };
  verification?: { level?: Level };
  certifications?: { terms: string[]; mode?: "all" | "any"; level?: Level };
  availability?: { level?: Level };
  weights?: Partial<Record<Criterion, number>>;
}

export interface MatchProfile {
  id: string;
  name: string;
  trades?: string[];
  keywords?: string[]; // search keywords, products and services
  text?: string | null; // summary / about text
  state?: string | null;
  city?: string | null;
  service_states?: string[]; // other states the company says it serves
  radius_km?: number | null;
  projects?: { title: string; description?: string | null }[] | null; // null / [] = none recorded (unknown)
  verified?: boolean | null;
  suspended?: boolean; // verification revoked / documented disqualification
  certs?: string[] | null;
  max_project_value_cr?: number | null;
  turnover_cr?: number | null;
  available?: boolean | null;
  updated_at?: string | null;
}

export interface CriterionResult { key: Criterion; label: string; level: Level; weight: number; sim: number | null; status: Status; note: string }
export interface MatchResult {
  id: string;
  name: string;
  group: Group;
  rank: number | null; // 1 = best match, inside the eligible group only
  label: string;
  score: number; // 0-100
  evidence: number; // 0-100
  criteria: CriterionResult[];
  matched: string[];
  partial: string[];
  missing: string[];
  failed: string[];
  gaps: string[]; // required - confirmed
  coverage: number | null; // requirement coverage of the trade terms, 0-100
  jaccard: number | null; // 0-100
  symmetric_difference: number | null;
  relevant_projects: string[];
  verified: boolean;
  reason: string;
}
export interface MatchResponse {
  version: string;
  considered: number;
  counts: { eligible: number; potential: number; not_eligible: number };
  results: MatchResult[]; // eligible, then potentially eligible
  not_eligible: MatchResult[];
}

// ---------------------------------------------------------------- sets
export const intersect = <T>(a: Set<T>, b: Set<T>): Set<T> => new Set([...a].filter((x) => b.has(x)));
export const union = <T>(a: Set<T>, b: Set<T>): Set<T> => new Set([...a, ...b]);
export const difference = <T>(a: Set<T>, b: Set<T>): Set<T> => new Set([...a].filter((x) => !b.has(x)));
export const symmetricDifference = <T>(a: Set<T>, b: Set<T>): Set<T> => union(difference(a, b), difference(b, a));
export const jaccard = <T>(a: Set<T>, b: Set<T>): number => (a.size + b.size === 0 ? 0 : intersect(a, b).size / union(a, b).size);
export const requirementCoverage = <T>(required: Set<T>, have: Set<T>): number => (required.size === 0 ? 0 : intersect(required, have).size / required.size);

// ---------------------------------------------------------------- words
/** Lower case, letters and digits only, "&" read as "and", a plural "s" dropped (works -> work). */
export function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w))
    .join(" ");
}

const PHRASES = new Map<string, string>(); // normalised word or phrase -> concept
const PHRASES_OF = new Map<string, string[]>(); // concept -> its normalised phrases
for (const [concept, words] of Object.entries(TAXONOMY.concepts)) {
  const list: string[] = [];
  for (const w of [concept, ...words]) {
    const n = norm(w);
    if (!n) continue;
    if (!PHRASES.has(n)) PHRASES.set(n, concept);
    if (!list.includes(n)) list.push(n);
  }
  PHRASES_OF.set(concept, list);
}
const FAMILIES_OF = new Map<string, string[]>(); // concept -> concepts of the same families (itself excluded)
for (const members of Object.values(TAXONOMY.families)) {
  for (const c of members) {
    const cur = FAMILIES_OF.get(c) ?? [];
    for (const m of members) if (m !== c && !cur.includes(m)) cur.push(m);
    FAMILIES_OF.set(c, cur);
  }
}

const pad = (parts: string[]): string => ` ${parts.map(norm).filter(Boolean).join(" | ")} `;
const phrasesOf = (concept: string): string[] => PHRASES_OF.get(concept) ?? [concept];
const hasConcept = (padded: string, concept: string): boolean => phrasesOf(concept).some((p) => padded.includes(` ${p} `));

/** The concept(s) a typed requirement stands for: an exact taxonomy word, else the taxonomy words found inside it, else the words themselves (matched literally). */
export function conceptsOf(term: string): string[] {
  const n = norm(term);
  if (!n) return [];
  const exact = PHRASES.get(n);
  if (exact) return [exact];
  const found: string[] = [];
  const padded = ` ${n} `;
  for (const concept of PHRASES_OF.keys()) if (hasConcept(padded, concept) && !found.includes(concept)) found.push(concept);
  return found.length ? found : [n];
}

/** Every taxonomy concept found in a list of words (used for the Jaccard / symmetric-difference display only). */
export function conceptsIn(parts: string[]): Set<string> {
  const padded = pad(parts);
  const out = new Set<string>();
  for (const concept of PHRASES_OF.keys()) if (hasConcept(padded, concept)) out.add(concept);
  return out;
}

// ---------------------------------------------------------------- criteria
interface Scored { sim: number | null; soft?: boolean; note: string; matched?: string[]; missing?: string[]; extra?: Record<string, unknown> }
const unknown = (note: string): Scored => ({ sim: null, note });

function levelOf(l?: Level): Level {
  return l === "preferred" || l === "optional" ? l : "mandatory";
}

/** Evidence strength of one required concept in a profile: listed trade 1, search keyword / product / service 0.75, profile text 0.5, related work 0.25, none 0. */
function strength(p: Prepared, concept: string): number {
  if (hasConcept(p.trades, concept)) return 1;
  if (hasConcept(p.keywords, concept)) return 0.75;
  if (hasConcept(p.text, concept)) return 0.5;
  for (const m of FAMILIES_OF.get(concept) ?? []) if (hasConcept(p.trades, m) || hasConcept(p.keywords, m)) return 0.25;
  return 0;
}

interface Prepared { trades: string; keywords: string; text: string; projects: string[]; profile: MatchProfile }
const prepare = (p: MatchProfile): Prepared => ({
  trades: pad(p.trades ?? []),
  keywords: pad(p.keywords ?? []),
  text: pad([p.text ?? "", p.name]),
  projects: (p.projects ?? []).map((x) => pad([x.title, x.description ?? ""])),
  profile: p,
});

function scoreTerms(termSets: string[][], mode: "all" | "any", have: (c: string) => number): { sim: number; strengths: number[] } {
  // each required term may mean several concepts (a typed phrase); the term's strength is the best of them
  const strengths = termSets.map((cs) => Math.max(0, ...cs.map(have)));
  const sim = mode === "any" ? Math.max(0, ...strengths) : strengths.reduce((a, b) => a + b, 0) / (strengths.length || 1);
  return { sim, strengths };
}

function scoreTrade(r: NonNullable<MatchRequest["trade"]>, p: Prepared): Scored {
  const terms = r.terms.filter((t) => norm(t));
  const known = p.profile.trades?.length || p.profile.keywords?.length || (p.profile.text ?? "").trim();
  if (!known) return unknown("No trades or services on file.");
  const sets = terms.map(conceptsOf);
  const { sim, strengths } = scoreTerms(sets, r.mode ?? "all", (c) => strength(p, c));
  const matched = terms.filter((_, i) => strengths[i] >= 0.5);
  const missing = terms.filter((_, i) => strengths[i] < 0.5);
  const note = sim >= MET ? `Does ${matched.join(", ")}.` : sim > 0 ? `Partly: ${matched.join(", ") || "related work only"}.` : "Does not list this work.";
  return { sim, note, matched, missing };
}

function scoreExperience(r: NonNullable<MatchRequest["experience"]>, p: Prepared): Scored {
  if (!p.projects.length) return unknown("No completed projects recorded.");
  const terms = r.terms.filter((t) => norm(t));
  const sets = terms.map(conceptsOf);
  const mode = r.mode ?? "any"; // an experience route is "this OR that" unless the buyer asks for all
  const hit: number[] = [];
  p.projects.forEach((txt, i) => {
    const per = sets.map((cs) => (cs.some((c) => hasConcept(txt, c)) ? 1 : 0) as number);
    const ok = !terms.length ? true : mode === "all" ? per.every((x) => x === 1) : per.some((x) => x === 1);
    if (ok) hit.push(i);
  });
  const n = hit.length;
  const min = r.min_projects && r.min_projects > 0 ? r.min_projects : 0;
  const sim = n === 0 ? 0 : min ? Math.min(1, n / min) : n === 1 ? 0.75 : n === 2 ? 0.9 : 1;
  const titles = hit.map((i) => p.profile.projects![i].title).slice(0, 5);
  // The recorded projects are a sample, not a full record: no similar project in them is "not shown", not a confirmed failure.
  const note = n ? `${n} similar project${n === 1 ? "" : "s"} recorded.` : "No similar project among the recorded ones.";
  return { sim, soft: n === 0, note, extra: { titles, count: n } };
}

function scoreGeography(r: NonNullable<MatchRequest["geography"]>, p: Prepared): Scored {
  const places = r.places.filter((x) => norm(x.state ?? "") || norm(x.city ?? ""));
  const s = norm(p.profile.state ?? "");
  const c = norm(p.profile.city ?? "");
  if (!s && !c) return unknown("No location on file.");
  const served = new Set((p.profile.service_states ?? []).map(norm));
  let best = 0;
  let why = "Outside the requested area.";
  for (const pl of places) {
    const ps = norm(pl.state ?? "");
    const pc = norm(pl.city ?? "");
    let sim = 0;
    let note = "";
    if (pc && c && pc === c && (!ps || !s || ps === s)) { sim = 1; note = `Based in ${p.profile.city}.`; }
    else if (ps && s && ps === s) { sim = pc ? 0.75 : 1; note = pc ? `Based in ${p.profile.state}, another city.` : `Based in ${p.profile.state}.`; }
    else if (ps && served.has(ps)) { sim = 0.9; note = `Serves ${pl.state}.`; }
    else if ((p.profile.radius_km ?? 0) >= 500) { sim = 0.5; note = `Covers up to ${p.profile.radius_km} km.`; }
    if (sim > best) { best = sim; why = note; }
  }
  return { sim: best, note: why };
}

function scoreCapacity(r: NonNullable<MatchRequest["capacity"]>, p: Prepared): Scored {
  const v = p.profile.max_project_value_cr;
  if (v === null || v === undefined) return unknown("Largest project value not stated.");
  const need = r.min_project_value_cr;
  const sim = v >= need ? 1 : v >= need * 0.5 ? 0.5 : 0;
  return { sim, note: `Handles projects up to ₹${v} crore (needed ₹${need} crore).` };
}

function scoreFinancial(r: NonNullable<MatchRequest["financial"]>, p: Prepared): Scored {
  const v = p.profile.turnover_cr;
  if (v === null || v === undefined) return unknown("Annual turnover not stated.");
  const need = r.min_turnover_cr;
  const sim = v >= need ? 1 : v >= need * 0.7 ? 0.5 : 0;
  return { sim, note: `Turnover ₹${v} crore (needed ₹${need} crore).` };
}

function scoreVerification(_r: NonNullable<MatchRequest["verification"]>, p: Prepared): Scored {
  if (p.profile.suspended) return { sim: 0, note: "Verification suspended or revoked." };
  if (p.profile.verified) return { sim: 1, note: "Verified by Bidcore." };
  return unknown("Not verified by Bidcore yet.");
}

function scoreCerts(r: NonNullable<MatchRequest["certifications"]>, p: Prepared): Scored {
  const have = p.profile.certs;
  if (!have || !have.length) return unknown("No licences or certifications recorded.");
  const terms = r.terms.filter((t) => norm(t));
  const padded = pad(have);
  const ok = terms.map((t) => padded.includes(` ${norm(t)} `) || norm(have.join(" ")).includes(norm(t)));
  const hits = ok.filter(Boolean).length;
  const sim = (r.mode ?? "all") === "any" ? (hits ? 1 : 0) : hits / (terms.length || 1);
  return { sim, note: hits ? `Holds ${terms.filter((_, i) => ok[i]).join(", ")}.` : "Does not hold the required licence.", matched: terms.filter((_, i) => ok[i]), missing: terms.filter((_, i) => !ok[i]) };
}

function scoreAvailability(_r: NonNullable<MatchRequest["availability"]>, p: Prepared): Scored {
  const a = p.profile.available;
  if (a === null || a === undefined) return unknown("Availability not confirmed.");
  return { sim: a ? 1 : 0, note: a ? "Available." : "Not available." };
}

const statusOf = (sim: number | null, soft = false): Status => soft ? "unknown" :  (sim === null ? "unknown" : sim >= MET ? "met" : sim <= 0 ? "failed" : "partial");

// ---------------------------------------------------------------- the engine
function active(req: MatchRequest): { key: Criterion; level: Level }[] {
  const out: { key: Criterion; level: Level }[] = [];
  const named = (terms?: string[]) => (terms ?? []).some((t) => norm(t));
  for (const key of CRITERIA) {
    const r = req[key];
    if (!r) continue;
    if (key === "trade" && !named(req.trade?.terms)) continue;
    if (key === "experience" && !named(req.experience?.terms)) continue;
    if (key === "certifications" && !named(req.certifications?.terms)) continue;
    if (key === "geography" && !(req.geography?.places ?? []).some((x) => norm(x.state ?? "") || norm(x.city ?? ""))) continue;
    if (key === "capacity" && !(Number(req.capacity?.min_project_value_cr) > 0)) continue;
    if (key === "financial" && !(Number(req.financial?.min_turnover_cr) > 0)) continue;
    out.push({ key, level: levelOf((r as { level?: Level }).level) });
  }
  return out;
}

function scoreOne(key: Criterion, req: MatchRequest, p: Prepared): Scored {
  switch (key) {
    case "trade": return scoreTrade(req.trade!, p);
    case "experience": return scoreExperience(req.experience!, p);
    case "geography": return scoreGeography(req.geography!, p);
    case "capacity": return scoreCapacity(req.capacity!, p);
    case "financial": return scoreFinancial(req.financial!, p);
    case "verification": return scoreVerification(req.verification!, p);
    case "certifications": return scoreCerts(req.certifications!, p);
    case "availability": return scoreAvailability(req.availability!, p);
  }
}

const r1 = (x: number): number => Math.round(x * 1000) / 10; // 0..1 -> percent with one decimal
const POSITION = ["Best match", "Second best match", "Third best match"];

export function assess(req: MatchRequest, profile: MatchProfile, act = active(req)): MatchResult {
  const p = prepare(profile);
  const weightOf = (k: Criterion, level: Level) => Math.max(0, req.weights?.[k] ?? DEFAULT_WEIGHTS[k]) * (level === "optional" ? OPTIONAL_FACTOR : 1);
  const total = act.reduce((s, a) => s + weightOf(a.key, a.level), 0);
  const criteria: CriterionResult[] = [];
  let scoreSum = 0;
  let knownW = 0;
  let projectCount = 0;
  let projectTitles: string[] = [];
  const termGaps: string[] = [];
  for (const a of act) {
    const sc = scoreOne(a.key, req, p);
    const w = total > 0 ? weightOf(a.key, a.level) / total : 0;
    scoreSum += w * (sc.sim ?? 0); // unknown counts as 0: it is never treated as a match
    if (sc.sim !== null && !sc.soft) knownW += w;
    if (a.key === "experience") { projectCount = Number((sc.extra as { count?: number } | undefined)?.count ?? 0); projectTitles = ((sc.extra as { titles?: string[] } | undefined)?.titles ?? []); }
    if ((a.key === "trade" || a.key === "certifications") && a.level === "mandatory" && statusOf(sc.sim, sc.soft) !== "met") for (const m of sc.missing ?? []) termGaps.push(`${LABELS[a.key]} - ${m}`);
    criteria.push({ key: a.key, label: LABELS[a.key], level: a.level, weight: Math.round(w * 1000) / 10, sim: sc.sim === null ? null : Math.round(sc.sim * 100) / 100, status: statusOf(sc.sim, sc.soft), note: sc.note });
  }
  const mandatory = criteria.filter((c) => c.level === "mandatory");
  const matched: string[] = [];
  const partial: string[] = [];
  const missing: string[] = [];
  const failed: string[] = [];
  if (profile.suspended) failed.push("Verification suspended or revoked: documented disqualification.");
  const group: Group = profile.suspended || mandatory.some((c) => c.status === "failed") ? "not_eligible" : mandatory.every((c) => c.status === "met") ? "eligible" : "potential";
  for (const c of criteria) {
    const line = `${c.label}: ${c.note}`;
    (c.status === "met" ? matched : c.status === "partial" ? partial : c.status === "failed" ? failed : missing).push(line);
  }
  // Set difference: what was required (and mandatory) minus what is confirmed
  const gaps = [...mandatory.filter((c) => c.status !== "met").map((c) => c.label), ...termGaps];
  const result: MatchResult = {
    id: profile.id,
    name: profile.name,
    group,
    rank: null,
    label: group === "eligible" ? "Fully eligible" : group === "potential" ? "Potentially eligible" : "Not eligible",
    score: r1(scoreSum),
    evidence: r1(total > 0 ? knownW : 0),
    criteria,
    matched,
    partial,
    missing,
    failed,
    gaps,
    coverage: null,
    jaccard: null,
    symmetric_difference: null,
    relevant_projects: projectTitles,
    verified: !!profile.verified && !profile.suspended,
    reason: "",
  };
  result.reason = explain(result);
  // keep the numbers the ranking needs without widening the public shape
  (result as MatchResult & { _p: number; _u: string; _a: number })._p = projectCount;
  (result as MatchResult & { _p: number; _u: string; _a: number })._u = profile.updated_at ?? "";
  (result as MatchResult & { _p: number; _u: string; _a: number })._a = profile.available ? 1 : 0;
  return result;
}

function explain(r: MatchResult): string {
  if (r.group === "not_eligible") return `Not eligible: ${r.failed.join(" ")}`;
  if (r.group === "potential") return `No requirement has failed, but ${r.gaps.join(", ") || "some evidence"} still needs to be confirmed.`;
  const strong = r.criteria.filter((c) => c.status === "met").map((c) => c.label.toLowerCase());
  return `Satisfies every mandatory requirement${strong.length ? ` (${strong.join(", ")})` : ""}; match ${r.score}% on ${r.evidence}% evidence.`;
}

type Ranked = MatchResult & { _p: number; _u: string; _a: number };
const byOrder = (a: Ranked, b: Ranked): number =>
  b.score - a.score || b.evidence - a.evidence || b._p - a._p || (a._u < b._u ? 1 : a._u > b._u ? -1 : 0) || b._a - a._a || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : a.name.toLowerCase() > b.name.toLowerCase() ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** The set measures (coverage, Jaccard, symmetric difference) are worked out only for the companies that are shown, after the ranking: they are display figures, not ranking inputs. */
function addSetMeasures(req: MatchRequest, r: MatchResult, profile: MatchProfile, reqTrade: Set<string>): void {
  if (!req.trade || !reqTrade.size) return;
  const capSet = conceptsIn([...(profile.trades ?? []), ...(profile.keywords ?? [])]);
  r.coverage = r1(req.trade.mode === "any" ? (intersect(reqTrade, capSet).size > 0 ? 1 : 0) : requirementCoverage(reqTrade, capSet));
  r.jaccard = r1(jaccard(reqTrade, capSet));
  r.symmetric_difference = symmetricDifference(reqTrade, capSet).size;
}

/** Score and group every profile, rank each group, and label the eligible ones Best / Second best / Third best / Match n. Fewer than three eligible is fine: nobody is promoted. */
export function matchContractors(req: MatchRequest, profiles: MatchProfile[], limit = 100): MatchResponse {
  const act = active(req);
  const all = profiles.map((p) => assess(req, p, act) as Ranked);
  const byId = new Map(profiles.map((p) => [p.id, p]));
  const reqTrade = new Set((req.trade?.terms ?? []).flatMap(conceptsOf));
  const eligible = all.filter((r) => r.group === "eligible").sort(byOrder);
  const potential = all.filter((r) => r.group === "potential").sort(byOrder);
  const out = all.filter((r) => r.group === "not_eligible").sort(byOrder);
  eligible.forEach((r, i) => { r.rank = i + 1; r.label = POSITION[i] ?? `Match ${i + 1}`; });
  const strip = (r: Ranked): MatchResult => { const { _p, _u, _a, ...rest } = r; void _p; void _u; void _a; return rest; };
  const shown = [...eligible, ...potential].slice(0, limit);
  const hidden = out.slice(0, limit);
  for (const r of [...shown, ...hidden]) addSetMeasures(req, r, byId.get(r.id)!, reqTrade);
  return {
    version: ALGORITHM_VERSION,
    considered: profiles.length,
    counts: { eligible: eligible.length, potential: potential.length, not_eligible: out.length },
    results: shown.map(strip),
    not_eligible: hidden.map(strip),
  };
}
