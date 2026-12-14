// The match form's fields (page address or JSON body) turned into a MatchRequest, and back into the words used to prefilter the database. Pure: no database.
import { conceptsOf, norm, type Level, type MatchRequest } from "@/lib/contractor-match-core";
import { TAXONOMY } from "@/lib/contractor-taxonomy";

export const LEVEL_CHOICES: { value: Level | "off"; label: string }[] = [
  { value: "mandatory", label: "Mandatory" },
  { value: "preferred", label: "Preferred" },
  { value: "optional", label: "Optional" },
  { value: "off", label: "Not needed" },
];

type Raw = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
const list = (v: string | string[] | undefined): string[] =>
  (Array.isArray(v) ? v : [v ?? ""]).flatMap((x) => x.split(/[,;\n]+/)).map((x) => x.trim().slice(0, 60)).filter(Boolean).slice(0, 12);
const level = (v: string | string[] | undefined, fallback: Level | "off"): Level | "off" => {
  const x = one(v);
  return x === "mandatory" || x === "preferred" || x === "optional" || x === "off" ? x : fallback;
};
const crore = (v: string | string[] | undefined): number => {
  const n = Number(one(v).replace(/[,\s]/g, ""));
  return Number.isFinite(n) && n > 0 && n < 1e6 ? n : 0;
};

/** Form fields -> request. A field left empty, or set to "Not needed", is not part of the request. */
export function parseMatchRequest(raw: Raw): MatchRequest {
  const req: MatchRequest = {};
  const work = list(raw.work);
  const lw = level(raw.work_level, "mandatory");
  if (work.length && lw !== "off") req.trade = { terms: work, mode: one(raw.work_mode) === "all" ? "all" : "any", level: lw };
  const exp = list(raw.exp);
  const le = level(raw.exp_level, "preferred");
  if (exp.length && le !== "off") req.experience = { terms: exp, mode: "any", level: le };
  const state = one(raw.state).slice(0, 60);
  const city = one(raw.city).slice(0, 60);
  const lg = level(raw.geo_level, "preferred");
  if ((state || city) && lg !== "off") req.geography = { places: [{ state: state || null, city: city || null }], level: lg };
  const value = crore(raw.value);
  const lc = level(raw.capacity_level, "mandatory");
  if (value && lc !== "off") req.capacity = { min_project_value_cr: value, level: lc };
  const turnover = crore(raw.turnover);
  const lf = level(raw.financial_level, "mandatory");
  if (turnover && lf !== "off") req.financial = { min_turnover_cr: turnover, level: lf };
  const certs = list(raw.cert);
  const lq = level(raw.cert_level, "mandatory");
  if (certs.length && lq !== "off") req.certifications = { terms: certs, mode: "all", level: lq };
  const lv = level(raw.verified_level, "off");
  if (lv !== "off") req.verification = { level: lv };
  const la = level(raw.available_level, "off");
  if (la !== "off") req.availability = { level: la };
  return req;
}

/** Lower-case words that any company with this work would have somewhere on its card: the database prefilter (a superset, so nobody who could match is dropped). */
export function searchWords(terms: string[]): string[] {
  const out = new Set<string>();
  for (const t of terms) {
    for (const c of conceptsOf(t)) {
      out.add(c);
      for (const w of TAXONOMY.concepts[c] ?? []) {
        out.add(w.toLowerCase());
        if (w.includes(" ")) out.add(w.toLowerCase().replace(/ /g, "-")); // "pre-engineered" is written with a hyphen on a card
      }
    }
    if (norm(t)) out.add(t.trim().toLowerCase());
  }
  return [...out].filter((w) => w.length >= 3).slice(0, 60);
}
