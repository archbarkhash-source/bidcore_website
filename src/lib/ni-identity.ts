// Network Intelligence step 2: the canonical company identity on the website's Neon database (design: bidcoreai/docs/network-intelligence/PHASE1_DESIGN.md).
// A MAPPING over the existing records (directory company, member company, registry company). It never copies a profile and never becomes a second directory.
// Matching rules are pure (ni-identity-core.ts); this file loads and stores. Every change is written to ni_identity_event so it can be explained and reversed.
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import {
  ATTRIBUTES,
  DERIVED_ATTRIBUTES,
  STORED_ATTRIBUTES,
  cleanFacts,
  domainOf,
  isAcquisitionSource,
  normalizeCin,
  normalizeGstin,
  normalizeName,
  normalizePan,
  panOfGstin,
  pickCard,
  resolve,
  type AcquisitionSource,
  type Attribute,
  type Facts,
  type KnownIdentity,
  type Resolution,
  type SourceSystem,
  SOURCE_SYSTEMS,
} from "@/lib/ni-identity-core";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = <T = Row>(sql: string, ...p: unknown[]) => db.$queryRawUnsafe<T[]>(sql, ...p);
const x = (sql: string, ...p: unknown[]) => db.$executeRawUnsafe(sql, ...p);

export class NiError extends Error {
  constructor(public status: number, public code: string, message: string, public extra?: unknown) {
    super(message);
  }
}

async function event(identityId: string | null, action: string, before: unknown, after: unknown, actor: string) {
  await x(`INSERT INTO ni_identity_event (identity_id, action, before, after, actor) VALUES ($1, $2, $3::jsonb, $4::jsonb, $5)`, identityId, action, JSON.stringify(before ?? null), JSON.stringify(after ?? null), actor);
}

// ------------------------------------------------------------------ loading
export async function loadKnown(): Promise<KnownIdentity[]> {
  const ids = await q(`SELECT id, state FROM ni_identity WHERE status = 'active'`);
  const byId = new Map<string, KnownIdentity>(ids.map((r) => [r.id, { id: r.id, names: [], state: r.state, cins: [], gstins: [], pans: [], domains: [] }]));
  for (const r of await q(`SELECT i.identity_id, i.kind, i.value FROM ni_identity_identifier i JOIN ni_identity n ON n.id = i.identity_id WHERE n.status = 'active'`)) {
    const k = byId.get(r.identity_id);
    if (!k) continue;
    if (r.kind === "cin") k.cins.push(r.value);
    else if (r.kind === "gstin") k.gstins.push(r.value);
    else if (r.kind === "pan") k.pans.push(r.value);
    else if (r.kind === "domain") k.domains.push(r.value);
  }
  for (const r of await q(`SELECT m.identity_id, m.name, m.kind FROM ni_identity_name m JOIN ni_identity n ON n.id = m.identity_id WHERE n.status = 'active'`)) byId.get(r.identity_id)?.names.push({ name: r.name, kind: r.kind });
  return [...byId.values()];
}

// ------------------------------------------------------------------ facts that are stored on an identity
async function addIdentifier(identityId: string, kind: "cin" | "gstin" | "pan" | "domain", value: string, source: string, verified = false): Promise<boolean> {
  if (["cin", "gstin", "pan"].includes(kind)) {
    const other = await q(`SELECT identity_id FROM ni_identity_identifier WHERE kind = $1 AND value = $2 AND identity_id <> $3`, kind, value, identityId);
    if (other.length) return false; // belongs to another identity: a merge for a person to decide, never a silent move
  }
  await x(`INSERT INTO ni_identity_identifier (identity_id, kind, value, verified, source) VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (identity_id, kind, value) DO UPDATE SET verified = ni_identity_identifier.verified OR EXCLUDED.verified`, identityId, kind, value, verified, source);
  return true;
}

async function addName(identityId: string, name: string, kind: "legal" | "trading" | "former", source: string) {
  const norm = normalizeName(name);
  if (!norm) return;
  if (kind === "legal") {
    // a new legal name: the current one is not deleted, it becomes a FORMER name (the company changed its name)
    await x(`UPDATE ni_identity_name SET kind = 'former' WHERE identity_id = $1 AND kind = 'legal' AND normalized <> $2`, identityId, norm);
  }
  await x(`INSERT INTO ni_identity_name (identity_id, name, normalized, kind, source) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (identity_id, normalized, kind) DO NOTHING`, identityId, name.trim(), norm, kind, source);
}

async function absorb(identityId: string, facts: Facts, source: string, verified = false): Promise<{ skippedIdentifiers: string[] }> {
  const f = cleanFacts(facts);
  const skipped: string[] = [];
  const ids: ["cin" | "gstin" | "pan" | "domain", string][] = [];
  if (f.cin) ids.push(["cin", f.cin]);
  for (const g of f.gstins) ids.push(["gstin", g]);
  for (const p of f.pans) ids.push(["pan", p]);
  if (f.domain) ids.push(["domain", f.domain]);
  for (const [k, v] of ids) if (!(await addIdentifier(identityId, k, v, source, verified && k !== "domain"))) skipped.push(`${k}:${v}`);
  if (f.legalName) {
    // a name seen on a record never replaces the legal name (only a staff name change does): a known name is kept as it is, a new one becomes an alias
    const known = await q(`SELECT kind FROM ni_identity_name WHERE identity_id = $1 AND normalized = $2`, identityId, normalizeName(f.legalName));
    if (!known.length) {
      const hasLegal = (await q(`SELECT 1 FROM ni_identity_name WHERE identity_id = $1 AND kind = 'legal' LIMIT 1`, identityId)).length > 0;
      await addName(identityId, f.legalName, hasLegal ? "trading" : "legal", source);
    }
  }
  if (f.tradingName) await addName(identityId, f.tradingName, "trading", source);
  await x(`UPDATE ni_identity SET updated_at = now(), state = COALESCE(state, $2) WHERE id = $1`, identityId, f.state);
  return { skippedIdentifiers: skipped };
}

// ------------------------------------------------------------------ public operations
export async function resolveFacts(facts: Facts): Promise<Resolution> {
  return resolve(facts, await loadKnown());
}

export interface CreateInput {
  facts: Facts;
  originSource: string;
  originRef?: string | null;
  attributes?: { attribute: Attribute; source: string; note?: string }[];
}

/** Creates the identity of a company, or returns the one an EXACT identifier already points at. A similar name never merges: the candidates come back for a person. */
export async function createIdentity(input: CreateInput, actor: string) {
  const name = (input.facts.legalName ?? "").trim();
  if (name.length < 2) throw new NiError(400, "BAD_FACTS", "A legal name is required.");
  if (!isAcquisitionSource(input.originSource)) throw new NiError(400, "BAD_SOURCE", `origin_source must be one of the acquisition sources.`);
  const res = await resolveFacts(input.facts);
  if (res.conflicts.length) throw new NiError(409, "CONFLICT", "The identifiers conflict with existing identities. A person must review them.", res);
  if (res.exact.length === 1) {
    const id = res.exact[0].identityId;
    const { skippedIdentifiers } = await absorb(id, input.facts, `request:${input.originSource}`);
    await event(id, "identity_seen_again", null, { via: res.exact[0].via, origin_source: input.originSource }, actor);
    return { created: false, identity: await getIdentity(id), resolution: res, skippedIdentifiers };
  }
  const f = cleanFacts(input.facts);
  const id = randomUUID();
  await x(`INSERT INTO ni_identity (id, legal_name, state, origin_source, origin_ref) VALUES ($1, $2, $3, $4, $5)`, id, f.legalName, f.state, input.originSource, input.originRef ?? null);
  await absorb(id, input.facts, `request:${input.originSource}`);
  const attrs = input.attributes ?? (input.originSource === "automated_research" ? [{ attribute: "researched" as Attribute, source: "automated_research" }] : []);
  for (const a of attrs) await setAttribute(id, a.attribute, true, a.source, a.note ?? null, actor, false);
  await event(id, "identity_created", null, { origin_source: input.originSource, origin_ref: input.originRef ?? null, candidates: res.candidates.map((c) => c.identityId) }, actor);
  return { created: true, identity: await getIdentity(id), resolution: res, skippedIdentifiers: [] as string[] };
}

export async function setAttribute(identityId: string, attribute: string, value: boolean, source: string, note: string | null, actor: string, audit = true) {
  if (!(ATTRIBUTES as readonly string[]).includes(attribute)) throw new NiError(400, "BAD_ATTRIBUTE", "Unknown attribute.");
  if ((DERIVED_ATTRIBUTES as string[]).includes(attribute)) throw new NiError(400, "DERIVED_ATTRIBUTE", `"${attribute}" is read from the website's own records and cannot be set here.`);
  if (!source || source.trim().length < 2) throw new NiError(400, "SOURCE_REQUIRED", "Every attribute needs its source.");
  const before = await q(`SELECT value, source, asserted_at FROM ni_identity_attribute WHERE identity_id = $1 AND attribute = $2`, identityId, attribute);
  await x(`INSERT INTO ni_identity_attribute (identity_id, attribute, value, source, note, asserted_by) VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (identity_id, attribute) DO UPDATE SET value = EXCLUDED.value, source = EXCLUDED.source, note = EXCLUDED.note, asserted_at = now(), asserted_by = EXCLUDED.asserted_by`,
    identityId, attribute, value, source.trim().slice(0, 200), note, actor);
  if (audit) await event(identityId, "attribute_set", before[0] ?? null, { attribute, value, source }, actor);
}

export async function addIdentifierTo(identityId: string, kind: string, value: string, verified: boolean, source: string, actor: string) {
  await mustBeActive(identityId);
  const norm = kind === "cin" ? normalizeCin(value) : kind === "gstin" ? normalizeGstin(value) : kind === "pan" ? normalizePan(value) : kind === "domain" ? domainOf(value) : null;
  if (!norm) throw new NiError(400, "BAD_IDENTIFIER", `That is not a valid ${kind}.`);
  const kinds: ["cin" | "gstin" | "pan" | "domain", string][] = [[kind as "cin", norm]];
  if (kind === "gstin") kinds.push(["pan", panOfGstin(norm)!]);
  for (const [k, v] of kinds) {
    if (!(await addIdentifier(identityId, k, v, source, verified))) throw new NiError(409, "IDENTIFIER_BELONGS_TO_ANOTHER", `That ${k} already belongs to another identity (a merge for a person to review).`);
  }
  await event(identityId, "identifier_added", null, { kind, value: norm, verified, source }, actor);
}

export async function addNameTo(identityId: string, name: string, kind: "legal" | "trading" | "former", source: string, actor: string) {
  await mustBeActive(identityId);
  if (!["legal", "trading", "former"].includes(kind) || normalizeName(name).length < 2) throw new NiError(400, "BAD_NAME", "A name and its kind (legal, trading, former) are required.");
  const before = await q(`SELECT name, kind FROM ni_identity_name WHERE identity_id = $1`, identityId);
  await addName(identityId, name, kind, source);
  if (kind === "legal") await x(`UPDATE ni_identity SET legal_name = $2, updated_at = now() WHERE id = $1`, identityId, name.trim());
  await event(identityId, "name_added", before, { name, kind, source }, actor);
}

async function mustBeActive(id: string) {
  const r = await q(`SELECT status FROM ni_identity WHERE id = $1`, id);
  if (!r.length) throw new NiError(404, "NOT_FOUND", "No such identity.");
  if (r[0].status !== "active") throw new NiError(409, "NOT_ACTIVE", "This identity was merged into another one.");
}

// ------------------------------------------------------------------ records of the existing stores
interface SourceFacts {
  facts: Facts;
  userId?: string | null; // member company / directory "member:<userId>"
  listed?: boolean;
  claimed?: boolean | null;
}

async function tableHas(table: string): Promise<boolean> {
  return !!(await q<{ t: string | null }>(`SELECT to_regclass($1)::text AS t`, table))[0]?.t;
}
async function columns(table: string): Promise<Set<string>> {
  return new Set((await q(`SELECT column_name FROM information_schema.columns WHERE table_name = $1`, table)).map((r) => r.column_name as string));
}

export async function sourceFacts(system: SourceSystem, sourceId: string): Promise<SourceFacts | null> {
  if (system === "directory_company") {
    if (!(await tableHas("directory_companies"))) return null;
    const r = (await q(`SELECT id, key, name, state, website, listed FROM directory_companies WHERE id = $1::int`, sourceId))[0];
    return r ? { facts: { legalName: r.name, state: r.state, domain: r.website }, userId: String(r.key).startsWith("member:") ? String(r.key).slice(7) : null, listed: r.listed } : null;
  }
  if (system === "member_company") {
    if (!(await tableHas("member_companies"))) return null;
    const r = (await q(`SELECT id, "userId", "companyName", state, website, listed FROM member_companies WHERE id = $1`, sourceId))[0];
    if (!r) return null;
    // the optional CIN / GSTIN the member typed on the form (a claim, see member-identifiers.ts)
    const own = (await tableHas("member_company_identifiers")) ? (await q(`SELECT cin, gstin FROM member_company_identifiers WHERE user_id = $1`, r.userId))[0] : null;
    return { facts: { legalName: r.companyName, state: r.state, domain: r.website, cin: own?.cin ?? null, gstins: own?.gstin ? [own.gstin] : [] }, userId: r.userId, listed: r.listed };
  }
  if (system === "company") {
    if (!(await tableHas("companies"))) return null;
    const cols = await columns("companies");
    const stateJoin = (await tableHas("states")) && cols.has("stateId");
    const r = (await q(
      `SELECT c.id, c.name, c.cin, c.website${cols.has("gstin") ? ", c.gstin" : ""}${cols.has("claimed") ? ", c.claimed" : ""}${stateJoin ? ", s.name AS state_name" : ""}
         FROM companies c ${stateJoin ? `LEFT JOIN states s ON s.id = c."stateId"` : ""} WHERE c.id = $1`, sourceId))[0];
    return r ? { facts: { legalName: r.name, cin: r.cin, gstins: r.gstin ? [r.gstin] : [], state: r.state_name ?? null, domain: r.website }, claimed: cols.has("claimed") ? !!r.claimed : null } : null;
  }
  return null;
}

// ------------------------------------------------------------------ links
interface LinkInput {
  identityId: string;
  system: SourceSystem;
  sourceId: string;
  basis: string;
  cls: "exact" | "probable" | "manual";
  status: "proposed" | "confirmed";
  evidence: unknown;
  actor: string;
}

async function writeLink(l: LinkInput): Promise<string> {
  const existing = await q(`SELECT id FROM ni_identity_link WHERE identity_id = $1 AND source_system = $2 AND source_id = $3`, l.identityId, l.system, l.sourceId);
  const id = existing[0]?.id ?? randomUUID();
  if (existing.length) {
    await x(`UPDATE ni_identity_link SET match_basis = $2, match_class = $3, status = $4, evidence = $5::jsonb, decided_by = $6, decided_at = CASE WHEN $4 = 'confirmed' THEN now() ELSE decided_at END WHERE id = $1`,
      id, l.basis, l.cls, l.status, JSON.stringify(l.evidence ?? null), l.status === "confirmed" ? l.actor : null);
  } else {
    await x(`INSERT INTO ni_identity_link (id, identity_id, source_system, source_id, match_basis, match_class, status, evidence, decided_by, decided_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, CASE WHEN $7 = 'confirmed' THEN now() ELSE NULL END)`,
      id, l.identityId, l.system, l.sourceId, l.basis, l.cls, l.status, JSON.stringify(l.evidence ?? null), l.status === "confirmed" ? l.actor : null);
  }
  return id;
}

/** After a link is confirmed: what the identity learns from that record, who registered when, and which directory cards the desktop programs now show. */
async function afterConfirm(identityId: string, system: SourceSystem, sourceId: string, actor: string, registrationSource?: string) {
  const sf = await sourceFacts(system, sourceId);
  if (sf) await absorb(identityId, sf.facts, `${system}:${sourceId}`);
  if (system === "member_company") {
    const rs = registrationSource && isAcquisitionSource(registrationSource) ? registrationSource : "website_registration";
    await x(`UPDATE ni_identity SET registration_source = COALESCE(registration_source, $2), registered_at = COALESCE(registered_at, now()) WHERE id = $1`, identityId, rs);
    // the member's own directory card (written when the member registered) belongs to the same company: it follows the member company, by the account
    const uid = sf?.userId;
    if (uid && (await tableHas("directory_companies"))) {
      for (const d of await q(`SELECT id FROM directory_companies WHERE key = $1`, `member:${uid}`)) {
        if ((await q(`SELECT 1 FROM ni_identity_link WHERE source_system = 'directory_company' AND source_id = $1 AND status = 'confirmed'`, String(d.id))).length) continue;
        await writeLink({ identityId, system: "directory_company", sourceId: String(d.id), basis: "account", cls: "exact", status: "confirmed", evidence: { account: uid }, actor });
      }
    }
  }
  await recomputeCards(identityId, actor);
}

/** One card per identity in the desktop feed: the registered member's own card, else the lowest id. The others are suppressed (and their timestamp touched so every program notices). */
export async function recomputeCards(identityId: string, actor = "system") {
  const cards = await q(
    `SELECT d.id, d.key FROM ni_identity_link l JOIN directory_companies d ON d.id = l.source_id::int
      WHERE l.identity_id = $1 AND l.source_system = 'directory_company' AND l.status = 'confirmed'`, identityId).catch(() => [] as Row[]);
  const pick = pickCard(cards.map((c) => ({ directoryId: Number(c.id), key: String(c.key) })));
  const current = new Set((await q(`SELECT directory_id FROM ni_card_suppression WHERE identity_id = $1`, identityId)).map((r) => Number(r.directory_id)));
  const want = new Set(pick.suppress);
  const add = [...want].filter((d) => !current.has(d));
  const remove = [...current].filter((d) => !want.has(d));
  for (const d of add) await x(`INSERT INTO ni_card_suppression (directory_id, identity_id) VALUES ($1, $2) ON CONFLICT (directory_id) DO UPDATE SET identity_id = EXCLUDED.identity_id`, d, identityId);
  for (const d of remove) await x(`DELETE FROM ni_card_suppression WHERE directory_id = $1`, d);
  for (const d of [...add, ...remove]) await x(`UPDATE directory_companies SET updated_at = now() WHERE id = $1`, d);
  if (add.length || remove.length) await event(identityId, "cards_recomputed", { suppressed: [...current] }, { shown: pick.show, suppressed: pick.suppress }, actor);
}

export async function decideLink(linkId: string, action: string, note: string | null, actor: string, registrationSource?: string) {
  const l = (await q(`SELECT * FROM ni_identity_link WHERE id = $1`, linkId))[0];
  if (!l) throw new NiError(404, "NOT_FOUND", "No such link.");
  const before = { status: l.status, class: l.match_class };
  if (action === "confirm") {
    if (l.status !== "proposed") throw new NiError(409, "NOT_PROPOSED", "Only a proposed link can be confirmed.");
    const selfDeclared = !!(l.evidence && (l.evidence as { self_declared?: boolean }).self_declared);
    if ((l.match_class === "probable" || selfDeclared) && (!note || note.trim().length < 5)) throw new NiError(400, "NOTE_REQUIRED", selfDeclared ? "The member typed this identifier itself: say how you checked it (for example the MCA or GST portal)." : "A probable match needs the evidence you checked (at least a short note).");
    try {
      await x(`UPDATE ni_identity_link SET status = 'confirmed', decided_by = $2, decided_at = now(), evidence = COALESCE(evidence, '{}'::jsonb) || $3::jsonb WHERE id = $1`, linkId, actor, JSON.stringify({ confirmed_note: note }));
    } catch {
      throw new NiError(409, "ALREADY_LINKED", "That record is already linked to an identity. Reverse that link first.");
    }
    await afterConfirm(l.identity_id, l.source_system, l.source_id, actor, registrationSource);
    // the same record proposed to other identities is settled by this decision
    await x(`UPDATE ni_identity_link SET status = 'rejected', decided_by = $2, decided_at = now() WHERE source_system = $3 AND source_id = $4 AND status = 'proposed' AND id <> $1`, linkId, actor, l.source_system, l.source_id);
  } else if (action === "reject") {
    if (l.status !== "proposed") throw new NiError(409, "NOT_PROPOSED", "Only a proposed link can be rejected.");
    await x(`UPDATE ni_identity_link SET status = 'rejected', decided_by = $2, decided_at = now(), evidence = COALESCE(evidence, '{}'::jsonb) || $3::jsonb WHERE id = $1`, linkId, actor, JSON.stringify({ rejected_note: note }));
  } else if (action === "reverse") {
    if (l.status !== "confirmed") throw new NiError(409, "NOT_CONFIRMED", "Only a confirmed link can be reversed.");
    if (!note || note.trim().length < 5) throw new NiError(400, "NOTE_REQUIRED", "Say why the link is being reversed.");
    await x(`UPDATE ni_identity_link SET status = 'reversed', decided_by = $2, decided_at = now(), evidence = COALESCE(evidence, '{}'::jsonb) || $3::jsonb WHERE id = $1`, linkId, actor, JSON.stringify({ reversed_note: note }));
    if (l.source_system === "member_company") {
      // the member's own directory card was linked because of this registration: it goes back with it
      const uid = (await sourceFacts("member_company", l.source_id))?.userId;
      if (uid) await x(`UPDATE ni_identity_link SET status = 'reversed', decided_by = $2, decided_at = now() WHERE identity_id = $1 AND source_system = 'directory_company' AND match_basis = 'account' AND status = 'confirmed' AND source_id IN (SELECT id::text FROM directory_companies WHERE key = $3)`, l.identity_id, actor, `member:${uid}`);
    }
    await recomputeCards(l.identity_id, actor);
  } else throw new NiError(400, "BAD_ACTION", "action must be confirm, reject or reverse.");
  await event(l.identity_id, `link_${action}`, before, { link: linkId, source: `${l.source_system}:${l.source_id}`, note }, actor);
  return (await q(`SELECT id, identity_id, source_system, source_id, match_basis, match_class, status FROM ni_identity_link WHERE id = $1`, linkId))[0];
}

/** "This record is a different company": makes its own identity and settles any proposals for it. */
export async function identityFromRecord(system: string, sourceId: string, originSource: string, actor: string) {
  if (!(SOURCE_SYSTEMS as readonly string[]).includes(system)) throw new NiError(400, "BAD_SYSTEM", "Unknown source system.");
  const sf = await sourceFacts(system as SourceSystem, sourceId);
  if (!sf) throw new NiError(404, "NOT_FOUND", "No such record.");
  if ((await q(`SELECT 1 FROM ni_identity_link WHERE source_system = $1 AND source_id = $2 AND status = 'confirmed'`, system, sourceId)).length) throw new NiError(409, "ALREADY_LINKED", "That record already has an identity.");
  const f = cleanFacts(sf.facts);
  const id = randomUUID();
  await x(`INSERT INTO ni_identity (id, legal_name, state, origin_source, origin_ref) VALUES ($1, $2, $3, $4, $5)`, id, f.legalName, f.state, isAcquisitionSource(originSource) ? originSource : "existing_directory", `${system}:${sourceId}`);
  await absorb(id, sf.facts, `${system}:${sourceId}`);
  await writeLink({ identityId: id, system: system as SourceSystem, sourceId, basis: "manual", cls: "manual", status: "confirmed", evidence: { reason: "a person decided this is a separate company" }, actor });
  await x(`UPDATE ni_identity_link SET status = 'rejected', decided_by = $3, decided_at = now() WHERE source_system = $1 AND source_id = $2 AND status = 'proposed'`, system, sourceId, actor);
  await afterConfirm(id, system as SourceSystem, sourceId, actor);
  await event(id, "identity_created_from_record", null, { source: `${system}:${sourceId}` }, actor);
  return getIdentity(id);
}

// ------------------------------------------------------------------ discovery over the existing stores
export interface DiscoverResult {
  created: number;
  linked: number;
  proposed: number;
  conflicts: number;
  waiting: number;
  skipped: number;
}

/** Sweeps the member companies, the directory and (link-only) the registry. Idempotent; a record that already has ANY link row (even rejected or reversed) is left to the people who decided. */
export async function discover(actor: string, opts: { registry?: boolean } = {}): Promise<DiscoverResult> {
  const out: DiscoverResult = { created: 0, linked: 0, proposed: 0, conflicts: 0, waiting: 0, skipped: 0 };
  const known = await loadKnown();
  const touched = new Set<string>();
  const hasLink = async (system: string, id: string) => (await q(`SELECT 1 FROM ni_identity_link WHERE source_system = $1 AND source_id = $2 LIMIT 1`, system, id)).length > 0;

  async function handle(system: SourceSystem, sourceId: string, sf: SourceFacts, canCreate: boolean, origin: AcquisitionSource) {
    if (await hasLink(system, sourceId)) return void out.skipped++;
    const res = resolve(sf.facts, known);
    const f = cleanFacts(sf.facts);
    if (res.conflicts.length) return void out.conflicts++;
    if (res.exact.length === 1 && system === "member_company") {
      // a CIN / GSTIN the MEMBER typed is a claim, not proof: anyone could type a competitor's. It is a strong proposal (exact, self-declared) that a person confirms.
      const e = res.exact[0];
      await writeLink({ identityId: e.identityId, system, sourceId, basis: e.via.join("+"), cls: "exact", status: "proposed", evidence: { via: e.via, self_declared: true }, actor });
      return void out.proposed++;
    }
    if (res.exact.length === 1) {
      const e = res.exact[0];
      await writeLink({ identityId: e.identityId, system, sourceId, basis: e.via.join("+"), cls: "exact", status: "confirmed", evidence: { via: e.via, self_declared: system === "member_company" }, actor });
      await afterConfirm(e.identityId, system, sourceId, actor);
      touched.add(e.identityId);
      return void out.linked++;
    }
    if (res.candidates.length) {
      for (const c of res.candidates) await writeLink({ identityId: c.identityId, system, sourceId, basis: c.reasons.join("+"), cls: "probable", status: "proposed", evidence: { reasons: c.reasons, score: c.score, warnings: c.warnings }, actor });
      return void out.proposed++;
    }
    if (!canCreate) return void out.skipped++;
    const id = randomUUID();
    await x(`INSERT INTO ni_identity (id, legal_name, state, origin_source, origin_ref) VALUES ($1, $2, $3, $4, $5)`, id, f.legalName, f.state, origin, `${system}:${sourceId}`);
    await absorb(id, sf.facts, `${system}:${sourceId}`);
    await writeLink({ identityId: id, system, sourceId, basis: "origin", cls: "exact", status: "confirmed", evidence: { reason: "first record of this company" }, actor });
    await afterConfirm(id, system, sourceId, actor);
    await event(id, "identity_created", null, { origin_source: origin, from: `${system}:${sourceId}` }, actor);
    known.push({ id, names: [{ name: f.legalName, kind: "legal" }], state: f.state, cins: f.cin ? [f.cin] : [], gstins: f.gstins, pans: f.pans, domains: f.domain ? [f.domain] : [] });
    touched.add(id);
    out.created++;
  }

  if (await tableHas("member_companies")) {
    for (const m of await q(`SELECT id FROM member_companies ORDER BY "createdAt"`)) {
      const sf = await sourceFacts("member_company", m.id);
      if (sf) await handle("member_company", m.id, sf, true, "website_registration");
    }
  }
  if (await tableHas("directory_companies")) {
    for (const d of await q(`SELECT id, key FROM directory_companies ORDER BY id`)) {
      const sf = await sourceFacts("directory_company", String(d.id));
      if (!sf) continue;
      const sid = String(d.id);
      if (sf.userId && !(await hasLink("directory_company", sid))) {
        // a registered member's own directory card follows the member company: same identity, by the account
        const mc = (await q(`SELECT id FROM member_companies WHERE "userId" = $1`, sf.userId))[0];
        const ml = mc ? (await q(`SELECT identity_id FROM ni_identity_link WHERE source_system = 'member_company' AND source_id = $1 AND status = 'confirmed'`, mc.id))[0] : null;
        if (ml) {
          await writeLink({ identityId: ml.identity_id, system: "directory_company", sourceId: sid, basis: "account", cls: "exact", status: "confirmed", evidence: { account: sf.userId }, actor });
          await afterConfirm(ml.identity_id, "directory_company", sid, actor);
          touched.add(ml.identity_id);
          out.linked++;
        } else out.waiting++; // the member company is itself awaiting a decision
        continue;
      }
      await handle("directory_company", sid, sf, true, "existing_directory");
    }
  }
  if (opts.registry && (await tableHas("companies"))) {
    for (const c of await q(`SELECT id FROM companies WHERE cin IS NOT NULL`)) {
      const sf = await sourceFacts("company", c.id);
      if (sf) await handle("company", c.id, sf, false, "existing_directory"); // link-only: the registry is never bulk-imported
    }
  }
  for (const id of touched) await recomputeCards(id, actor);
  if (out.created || out.linked || out.proposed) await event(null, "discover", null, out, actor);
  return out;
}

// ------------------------------------------------------------------ merge (reversible)
export async function mergeIdentities(fromId: string, toId: string, note: string, actor: string) {
  if (fromId === toId) throw new NiError(400, "SAME", "Choose two different identities.");
  if (!note || note.trim().length < 5) throw new NiError(400, "NOTE_REQUIRED", "Say what proves they are one company.");
  await mustBeActive(fromId);
  await mustBeActive(toId);
  const moved = {
    identifiers: (await q(`SELECT id FROM ni_identity_identifier WHERE identity_id = $1`, fromId)).map((r) => Number(r.id)),
    names: (await q(`SELECT id FROM ni_identity_name WHERE identity_id = $1`, fromId)).map((r) => Number(r.id)),
    links: (await q(`SELECT id FROM ni_identity_link WHERE identity_id = $1`, fromId)).map((r) => r.id as string),
  };
  // two live links of the SAME record cannot coexist: the merged identity keeps the target's (the ones set aside are remembered so an unmerge can restore them)
  const setAside = (await q(`UPDATE ni_identity_link SET status = 'reversed' WHERE identity_id = $1 AND status = 'confirmed' AND (source_system, source_id) IN (SELECT source_system, source_id FROM ni_identity_link WHERE identity_id = $2 AND status = 'confirmed') RETURNING id`, fromId, toId)).map((r) => r.id as string);
  await x(`UPDATE ni_identity_identifier SET identity_id = $2 WHERE identity_id = $1 AND NOT EXISTS (SELECT 1 FROM ni_identity_identifier t WHERE t.identity_id = $2 AND t.kind = ni_identity_identifier.kind AND t.value = ni_identity_identifier.value)`, fromId, toId);
  await x(`UPDATE ni_identity_name SET identity_id = $2 WHERE identity_id = $1 AND NOT EXISTS (SELECT 1 FROM ni_identity_name t WHERE t.identity_id = $2 AND t.normalized = ni_identity_name.normalized AND t.kind = ni_identity_name.kind)`, fromId, toId);
  const addedAttrs = (await q(`INSERT INTO ni_identity_attribute (identity_id, attribute, value, source, note, asserted_at, asserted_by)
      SELECT $2, attribute, value, source, note, asserted_at, asserted_by FROM ni_identity_attribute WHERE identity_id = $1 ON CONFLICT (identity_id, attribute) DO NOTHING RETURNING attribute`, fromId, toId)).map((r) => r.attribute as string);
  await x(`UPDATE ni_identity_link SET identity_id = $2 WHERE identity_id = $1 AND NOT EXISTS (SELECT 1 FROM ni_identity_link t WHERE t.identity_id = $2 AND t.source_system = ni_identity_link.source_system AND t.source_id = ni_identity_link.source_id)`, fromId, toId);
  await x(`UPDATE ni_identity SET status = 'merged', merged_into = $2, updated_at = now() WHERE id = $1`, fromId, toId);
  await x(`UPDATE ni_card_suppression SET identity_id = $2 WHERE identity_id = $1`, fromId, toId);
  await recomputeCards(toId, actor);
  await event(fromId, "merged", { ...moved, set_aside: setAside }, { into: toId, note, added_attributes: addedAttrs }, actor);
  return getIdentity(toId);
}

export async function unmerge(fromId: string, actor: string) {
  const ev = (await q(`SELECT id, before, after FROM ni_identity_event WHERE identity_id = $1 AND action = 'merged' ORDER BY id DESC LIMIT 1`, fromId))[0];
  const cur = (await q(`SELECT status, merged_into FROM ni_identity WHERE id = $1`, fromId))[0];
  if (!ev || !cur || cur.status !== "merged") throw new NiError(409, "NOT_MERGED", "This identity is not merged.");
  const moved = ev.before as { identifiers: number[]; names: number[]; links: string[]; set_aside?: string[] };
  const into = cur.merged_into as string;
  if (moved.identifiers.length) await x(`UPDATE ni_identity_identifier SET identity_id = $1 WHERE id = ANY($2::bigint[]) AND identity_id = $3`, fromId, moved.identifiers, into);
  if (moved.names.length) await x(`UPDATE ni_identity_name SET identity_id = $1 WHERE id = ANY($2::bigint[]) AND identity_id = $3`, fromId, moved.names, into);
  if (moved.links.length) {
    await x(`UPDATE ni_identity_link SET identity_id = $1 WHERE id = ANY($2::text[]) AND identity_id = $3`, fromId, moved.links, into);
  }
  if (moved.set_aside?.length) await x(`UPDATE ni_identity_link SET status = 'confirmed' WHERE id = ANY($1::text[]) AND status = 'reversed'`, moved.set_aside);
  for (const a of ((ev.after as { added_attributes?: string[] })?.added_attributes ?? [])) await x(`DELETE FROM ni_identity_attribute WHERE identity_id = $1 AND attribute = $2`, into, a);
  await x(`UPDATE ni_identity SET status = 'active', merged_into = NULL, updated_at = now() WHERE id = $1`, fromId);
  await recomputeCards(into, actor);
  await recomputeCards(fromId, actor);
  await event(fromId, "unmerged", null, { from: into }, actor);
  return getIdentity(fromId);
}

export async function setRelation(parentId: string, childId: string, kind: string, source: string, actor: string) {
  if (!["subsidiary", "joint_venture_member", "branch", "related"].includes(kind)) throw new NiError(400, "BAD_KIND", "kind must be subsidiary, joint_venture_member, branch or related.");
  if (parentId === childId) throw new NiError(400, "SAME", "Choose two different identities.");
  await mustBeActive(parentId);
  await mustBeActive(childId);
  await x(`INSERT INTO ni_identity_relation (parent_id, child_id, kind, source, created_by) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`, parentId, childId, kind, source, actor);
  await event(parentId, "relation_set", null, { child: childId, kind, source }, actor);
}

// ------------------------------------------------------------------ reading (never any phone, e-mail, address or note of a record)
export async function getIdentity(id: string) {
  const row = (await q(`SELECT * FROM ni_identity WHERE id = $1`, id))[0];
  if (!row) throw new NiError(404, "NOT_FOUND", "No such identity.");
  const names = await q(`SELECT name, kind, source, observed_at FROM ni_identity_name WHERE identity_id = $1 ORDER BY kind, name`, id);
  const identifiers = await q(`SELECT kind, value, verified, source, observed_at FROM ni_identity_identifier WHERE identity_id = $1 ORDER BY kind, value`, id);
  const links = await q(`SELECT id, source_system, source_id, match_basis, match_class, status, evidence, decided_by, decided_at FROM ni_identity_link WHERE identity_id = $1 ORDER BY created_at`, id);
  const stored = await q(`SELECT attribute, value, source, note, asserted_at FROM ni_identity_attribute WHERE identity_id = $1`, id);
  const confirmed = links.filter((l) => l.status === "confirmed");
  const memberLink = confirmed.find((l) => l.source_system === "member_company");
  const registryLink = confirmed.find((l) => l.source_system === "company");
  let memberListed = false;
  if (memberLink) memberListed = !!(await sourceFacts("member_company", memberLink.source_id))?.listed;
  let claimed: boolean | null = null;
  if (registryLink) claimed = (await sourceFacts("company", registryLink.source_id))?.claimed ?? null;
  const derived: Record<string, unknown> = {
    registered: { value: !!memberLink, derived: true, source: memberLink ? `member_company:${memberLink.source_id}` : null, since: memberLink?.decided_at ?? null },
    active_network_member: { value: !!memberLink && memberListed, derived: true, source: memberLink ? "member_company listed" : null },
    profile_claimed: { value: claimed === true, derived: true, known: claimed !== null, source: registryLink ? `company:${registryLink.source_id}` : null },
    identity_verified: { value: identifiers.some((i) => i.verified && i.kind !== "domain"), derived: true, source: "a verified CIN / GSTIN / PAN" },
  };
  const attributes: Record<string, unknown> = { ...derived };
  for (const a of STORED_ATTRIBUTES) attributes[a] = { value: false, derived: false };
  for (const a of stored) attributes[a.attribute] = { value: a.value, derived: false, source: a.source, note: a.note, since: a.asserted_at };
  return {
    id: row.id,
    legal_name: row.legal_name,
    state: row.state,
    status: row.status,
    merged_into: row.merged_into,
    acquisition: { origin_source: row.origin_source, origin_ref: row.origin_ref, origin_at: row.origin_at, registration_source: row.registration_source, registered_at: row.registered_at },
    names,
    identifiers,
    links,
    attributes,
  };
}

export async function reviewQueue() {
  return q(
    `SELECT l.id AS link_id, l.identity_id, i.legal_name AS identity_name, l.source_system, l.source_id, l.match_basis, l.evidence, l.created_at
       FROM ni_identity_link l JOIN ni_identity i ON i.id = l.identity_id WHERE l.status = 'proposed' AND i.status = 'active' ORDER BY (l.evidence->>'score')::float DESC NULLS LAST, l.created_at`);
}

export async function listIdentities(limit = 100) {
  return q(`SELECT id, legal_name, state, status, origin_source, registration_source FROM ni_identity ORDER BY updated_at DESC LIMIT ${Math.min(Math.max(limit, 1), 500)}`);
}
