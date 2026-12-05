"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { STATES } from "@/lib/data";
import { audit } from "./audit";
import { requireAdmin } from "./auth";
import { CONSULTANCY_MESSAGE, DEFAULT_CATEGORIES, MP, isConsultancyType, slugifyText, splitList, type AttributeDef } from "./constants";
import { deliver } from "./enquiry";
import { domainOf, normalizeCin, normalizeEmail, normalizeGstin, normalizeName, normalizeWebsite } from "./identity";
import { uniqueLegacySlug, uniqueMarketplaceSlug } from "./slugs";

// Every export here is a callable endpoint, so each one starts with requireAdmin() - nothing relies on the page that rendered the form.

const A = "/admin/marketplace";
const str = (v: FormDataEntryValue | null | undefined, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const go = (path: string, params: Record<string, string>): never => redirect(`${path}${path.includes("?") ? "&" : "?"}${new URLSearchParams(params)}`);
const back = (formData: FormData, fallback: string) => {
  const r = str(formData.get("return"), 300);
  return r.startsWith("/admin/") ? r : fallback;
};

// ── companies ───────────────────────────────────────────────────────────────────────────────────────────────────────

async function applyCompanyAction(action: string, id: string, note: string, actor: { id: string; email: string }): Promise<string | null> {
  const c = await db.company.findUnique({ where: { id }, include: { state: { select: { name: true } } } });
  if (!c) return "Company not found.";
  let data: Prisma.CompanyUpdateInput | null = null;
  switch (action) {
    case "publish":
      if (isConsultancyType(c.type)) return CONSULTANCY_MESSAGE;
      data = { marketplaceStatus: "published", publishedAt: c.publishedAt ?? new Date(), moderationNote: null, ...(c.marketplaceSlug ? {} : { marketplaceSlug: await uniqueMarketplaceSlug(c.displayName || c.name, c.cityName, c.state.name) }) };
      break;
    case "unpublish": data = { marketplaceStatus: "unlisted" }; break;
    case "reject": if (!note) return "Give a reason for rejecting."; data = { marketplaceStatus: "rejected", moderationNote: note }; break;
    case "suspend": if (!note) return "Give a reason for suspending."; data = { marketplaceStatus: "suspended", moderationNote: note }; break;
    case "feature": data = { featured: true }; break;
    case "unfeature": data = { featured: false }; break;
    case "verify": if (!note) return "Record the basis for verification (what evidence you reviewed)."; data = { verificationStatus: "verified", verifiedAt: new Date(), verifiedBasis: note }; break;
    case "unverify": data = { verificationStatus: "unverified", verifiedAt: null, verifiedBasis: null }; break;
    case "deactivate": data = { active: false, excludedReason: note || "Deactivated by admin", marketplaceStatus: "unlisted" }; break;
    case "activate": data = { active: true, excludedReason: null }; break;
  }
  if (!data) return "Unknown action.";
  await db.company.update({ where: { id }, data });
  await audit("company", id, `admin.${action}`, actor, note ? { note } : undefined);
  if (c.marketplaceSlug) revalidatePath(`${MP}/companies/${c.marketplaceSlug}`);
  return null;
}

export async function moderateCompany(formData: FormData) {
  const admin = await requireAdmin(A);
  const err = await applyCompanyAction(str(formData.get("action"), 20), str(formData.get("id"), 40), str(formData.get("note"), 500), admin);
  go(back(formData, `${A}/companies`), err ? { error: err } : { done: "1" });
}

/** One row's button in the companies table: the submitter value is "<action>:<companyId>" (the table is inside the bulk form, so a plain `action` field would clash). */
export async function moderateRow(formData: FormData) {
  const admin = await requireAdmin(A);
  const [action, id] = str(formData.get("row"), 80).split(":");
  const err = await applyCompanyAction(action ?? "", id ?? "", "", admin);
  go(back(formData, `${A}/companies`), err ? { error: err } : { done: "1" });
}

/** Bulk: publish / unpublish many selected companies at once (the main way to take imported records live). */
export async function bulkCompanies(formData: FormData) {
  const admin = await requireAdmin(A);
  const action = str(formData.get("action"), 20);
  if (!["publish", "unpublish", "reject"].includes(action)) go(back(formData, `${A}/companies`), { error: "Choose an action." });
  const ids = formData.getAll("ids").filter((x): x is string => typeof x === "string").slice(0, 200);
  if (ids.length === 0) go(back(formData, `${A}/companies`), { error: "Select at least one company." });
  let failed = 0;
  for (const id of ids) if (await applyCompanyAction(action, id, str(formData.get("note"), 500), admin)) failed++;
  go(back(formData, `${A}/companies`), failed ? { error: `${failed} of ${ids.length} could not be updated (a reason is required for rejections).` } : { done: String(ids.length) });
}

export async function saveCompanyAdmin(formData: FormData) {
  const admin = await requireAdmin(A);
  const id = str(formData.get("id"), 40);
  const fail = (e: string): never => go(id ? `${A}/companies/${id}` : `${A}/companies/new`, { error: e });
  const name = str(formData.get("name"), 300);
  const stateName = str(formData.get("state"), 100);
  const type = str(formData.get("type"), 100);
  const website = normalizeWebsite(str(formData.get("website"), 300));
  const email = normalizeEmail(str(formData.get("email"), 200));
  const cin = normalizeCin(str(formData.get("cin"), 30));
  const gstin = normalizeGstin(str(formData.get("gstin"), 30));
  if (name.length < 2) fail("Enter the company name.");
  if (!STATES.some((s) => s.name === stateName)) fail("Choose a state.");
  if (!type) fail("Choose a company type.");
  if (str(formData.get("website"), 300) && !website) fail("Invalid website.");
  if (str(formData.get("email"), 200) && !email) fail("Invalid email.");
  if (str(formData.get("cin"), 30) && !cin) fail("Invalid CIN.");
  if (str(formData.get("gstin"), 30) && !gstin) fail("Invalid GSTIN.");
  const state = await db.state.findFirst({ where: { name: stateName }, select: { id: true } });
  if (!state) fail("State not available.");

  const fields = {
    name,
    displayName: str(formData.get("displayName"), 200) || null,
    type,
    cityName: str(formData.get("city"), 120) || null,
    website, email,
    phone: str(formData.get("phone"), 40) || null,
    address: str(formData.get("address"), 400) || null,
    pinCode: str(formData.get("pinCode"), 6) || null,
    about: str(formData.get("about"), 4000) || null,
    cin, gstin,
    sourceNote: str(formData.get("sourceNote"), 300) || null,
    domain: domainOf(website) ?? (email ? email.split("@")[1] : null),
    normalizedName: normalizeName(name),
    specializations: splitList(str(formData.get("specializations"), 1500), 20, 60),
    capabilities: splitList(str(formData.get("capabilities"), 1500), 30, 80),
    certifications: splitList(str(formData.get("certifications"), 1500), 30, 80),
    industries: splitList(str(formData.get("industries"), 1500), 20, 60),
    operatingLocations: splitList(str(formData.get("operatingLocations"), 1500), 30, 60),
    contactPublic: formData.get("contactPublic") === "on",
  };
  if (id) {
    const before = await db.company.findUnique({ where: { id }, select: { stateId: true, marketplaceSlug: true, website: true, email: true, phone: true } });
    if (!before) fail("Company not found.");
    // changed website / email / phone must be verified again
    const reset = {
      ...(before!.website !== website || before!.email !== email ? { emailVerifiedAt: null } : {}),
      ...((before!.phone ?? null) !== (fields.phone ?? null) ? { phoneVerifiedAt: null, phoneVerifiedNumber: null } : {}),
    };
    await db.company.update({ where: { id }, data: { ...fields, ...reset, stateId: state!.id } });
    await audit("company", id, "admin.edited", admin);
    if (before!.marketplaceSlug) revalidatePath(`${MP}/companies/${before!.marketplaceSlug}`);
    go(`${A}/companies/${id}`, { done: "1" });
  }
  const created = await db.company.create({ data: { ...fields, stateId: state!.id, slug: await uniqueLegacySlug(state!.id, name), sourceType: "admin", sourceNote: fields.sourceNote ?? "Added by the Bidcore team", marketplaceStatus: "unlisted" } });
  await audit("company", created.id, "admin.created", admin);
  go(`${A}/companies/${created.id}`, { done: "1" });
}

// ── listings ────────────────────────────────────────────────────────────────────────────────────────────────────────

export async function moderateListing(formData: FormData) {
  const admin = await requireAdmin(A);
  const id = str(formData.get("id"), 40);
  const action = str(formData.get("action"), 20);
  const note = str(formData.get("note"), 500);
  const l = await db.marketplaceListing.findUnique({ where: { id } });
  const ret = back(formData, `${A}/listings`);
  if (!l) return go(ret, { error: "Listing not found." });
  let data: Prisma.MarketplaceListingUpdateInput | null = null;
  if (action === "approve") data = { status: "published", publishedAt: l.publishedAt ?? new Date(), expiresAt: new Date(Date.now() + 365 * 86400_000), rejectionReason: null };
  else if (action === "reject") {
    if (!note) return go(ret, { error: "Give a reason for rejecting." });
    data = { status: "rejected", rejectionReason: note };
  } else if (action === "unpublish") data = { status: "archived", rejectionReason: note || null };
  if (!data) return go(ret, { error: "Unknown action." });
  await db.marketplaceListing.update({ where: { id }, data });
  await audit("listing", id, `admin.${action}`, admin, note ? { note } : undefined);
  revalidatePath(`${MP}/${l.kind === "product" ? "products" : "services"}/${l.slug}`);
  go(ret, { done: "1" });
}

// ── claims ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export async function reviewClaim(formData: FormData) {
  const admin = await requireAdmin(A);
  const id = str(formData.get("id"), 40);
  const action = str(formData.get("action"), 10);
  const note = str(formData.get("note"), 500);
  const claim = await db.companyClaim.findUnique({ where: { id }, include: { company: true } });
  if (!claim || claim.status !== "pending") return go(`${A}/claims`, { error: "That claim was already reviewed." });
  if (action === "approve") {
    if (claim.company.claimedById && claim.company.claimedById !== claim.userId && formData.get("override") !== "1")
      return go(`${A}/claims`, { error: "Another member already manages this company. Tick “replace current manager” to override." });
    await db.$transaction([
      db.company.update({ where: { id: claim.companyId }, data: { claimed: true, claimedById: claim.userId, claimedAt: new Date() } }),
      db.companyClaim.update({ where: { id }, data: { status: "approved", reviewedById: admin.id, reviewNote: note || null, reviewedAt: new Date() } }),
    ]);
  } else if (action === "reject") {
    if (!note) return go(`${A}/claims`, { error: "Give a reason for rejecting the claim." });
    await db.companyClaim.update({ where: { id }, data: { status: "rejected", reviewedById: admin.id, reviewNote: note, reviewedAt: new Date() } });
  } else return go(`${A}/claims`, { error: "Unknown action." });
  await audit("company", claim.companyId, `claim.${action}`, admin, { claimId: id, note });
  go(`${A}/claims`, { done: "1" });
}

// ── reports and held enquiries ───────────────────────────────────────────────────────────────────────────────────────

export async function resolveReport(formData: FormData) {
  const admin = await requireAdmin(A);
  const id = str(formData.get("id"), 40);
  const action = str(formData.get("action"), 10);
  if (action !== "resolved" && action !== "dismissed") return go(`${A}/reports`, { error: "Unknown action." });
  await db.marketplaceReport.update({ where: { id }, data: { status: action, resolutionNote: str(formData.get("note"), 500) || null, resolvedAt: new Date() } });
  await audit("report", id, `report.${action}`, admin);
  go(`${A}/reports`, { done: "1" });
}

export async function moderateEnquiry(formData: FormData) {
  const admin = await requireAdmin(A);
  const id = str(formData.get("id"), 40);
  const action = str(formData.get("action"), 10);
  const e = await db.marketplaceEnquiry.findUnique({ where: { id } });
  if (!e) return go(`${A}/enquiries`, { error: "Not found." });
  if (action === "release") {
    await db.$transaction([
      db.marketplaceEnquiry.update({ where: { id }, data: { flagged: false } }),
      db.enquiryEvent.create({ data: { enquiryId: id, type: "moderation", actor: "admin", actorId: admin.id, body: "Reviewed by Bidcore and released to the supplier" } }),
    ]);
    await deliver(id);
  } else if (action === "spam") {
    await db.$transaction([
      db.marketplaceEnquiry.update({ where: { id }, data: { status: "spam" } }),
      db.enquiryEvent.create({ data: { enquiryId: id, type: "moderation", actor: "admin", actorId: admin.id, body: "Marked as spam" } }),
    ]);
  } else return go(`${A}/enquiries`, { error: "Unknown action." });
  await audit("enquiry", id, `enquiry.${action}`, admin);
  go(`${A}/enquiries`, { done: "1" });
}

// ── categories ──────────────────────────────────────────────────────────────────────────────────────────────────────

function parseAttributes(text: string): AttributeDef[] | string {
  if (!text.trim()) return [];
  const out: AttributeDef[] = [];
  // One per line:  label | text|number|select | unit (optional) | option1, option2 (select only)
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    const [label, type = "text", unit = "", options = ""] = line.split("|").map((x) => x.trim());
    if (!label) return "Each specification line needs a label.";
    if (!["text", "number", "select"].includes(type)) return `Unknown field type “${type}” (use text, number or select).`;
    const key = slugifyText(label, 40).replace(/-/g, "_");
    out.push({ key, label, type: type as AttributeDef["type"], ...(unit ? { unit } : {}), ...(type === "select" ? { options: splitList(options, 30, 60) } : {}) });
  }
  return out.slice(0, 20);
}

export async function saveCategory(formData: FormData) {
  const admin = await requireAdmin(A);
  const id = str(formData.get("id"), 40);
  const name = str(formData.get("name"), 120);
  const slug = slugifyText(str(formData.get("slug"), 80) || name, 80);
  const kind = ["product", "service", "both"].includes(str(formData.get("kind"), 10)) ? str(formData.get("kind"), 10) : "both";
  const parentId = str(formData.get("parentId"), 40) || null;
  const attrs = parseAttributes(str(formData.get("attributes"), 4000));
  if (!name || !slug) return go(`${A}/categories`, { error: "Enter a name." });
  if (typeof attrs === "string") return go(`${A}/categories`, { error: attrs });
  if (parentId && parentId === id) return go(`${A}/categories`, { error: "A category cannot be its own parent." });
  const data = { name, slug, kind, parentId, description: str(formData.get("description"), 400) || null, sortOrder: Number(str(formData.get("sortOrder"), 6)) || 0, active: formData.get("active") === "on", attributes: attrs as unknown as Prisma.InputJsonValue };
  try {
    if (id) await db.marketplaceCategory.update({ where: { id }, data });
    else await db.marketplaceCategory.create({ data });
  } catch {
    return go(`${A}/categories`, { error: "That slug is already used by another category." });
  }
  await audit("category", id || slug, id ? "category.updated" : "category.created", admin);
  revalidatePath(MP);
  go(`${A}/categories`, { done: "1" });
}

/** Copies DEFAULT_CATEGORIES into the database (idempotent: existing slugs are left untouched). */
export async function seedDefaultCategories() {
  const admin = await requireAdmin(A);
  let created = 0;
  for (const [i, c] of DEFAULT_CATEGORIES.entries()) {
    let parent = await db.marketplaceCategory.findUnique({ where: { slug: c.slug } });
    if (!parent) {
      parent = await db.marketplaceCategory.create({ data: { slug: c.slug, name: c.name, description: c.description, kind: c.kind, sortOrder: i, attributes: (c.attributes ?? []) as unknown as Prisma.InputJsonValue } });
      created++;
    }
    for (const [j, ch] of (c.children ?? []).entries()) {
      if (await db.marketplaceCategory.findUnique({ where: { slug: ch.slug }, select: { id: true } })) continue;
      await db.marketplaceCategory.create({ data: { slug: ch.slug, name: ch.name, kind: c.kind, parentId: parent.id, sortOrder: j, attributes: (ch.attributes ?? []) as unknown as Prisma.InputJsonValue } });
      created++;
    }
  }
  await audit("category", "defaults", "categories.seeded", admin, { created });
  revalidatePath(MP);
  go(`${A}/categories`, { done: String(created) });
}

// ── merge duplicates ────────────────────────────────────────────────────────────────────────────────────────────────

/** Merge `fromId` into `keepId`: listings, enquiries and claims move over, empty fields on the kept record are filled from the merged one, and the merged record is deactivated (never deleted) with an audit entry. */
export async function mergeCompanies(formData: FormData) {
  const admin = await requireAdmin(A);
  const keepId = str(formData.get("keepId"), 40);
  const fromId = str(formData.get("fromId"), 40);
  if (!keepId || !fromId || keepId === fromId) return go(`${A}/duplicates`, { error: "Choose two different companies." });
  const [keep, from] = await Promise.all([db.company.findUnique({ where: { id: keepId } }), db.company.findUnique({ where: { id: fromId } })]);
  if (!keep || !from) return go(`${A}/duplicates`, { error: "Company not found." });

  const fill = <T,>(a: T | null, b: T | null) => (a === null || a === undefined || (typeof a === "string" && !a) ? b : a);
  const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];
  await db.$transaction([
    db.marketplaceListing.updateMany({ where: { companyId: fromId }, data: { companyId: keepId } }),
    db.marketplaceEnquiry.updateMany({ where: { companyId: fromId }, data: { companyId: keepId } }),
    db.companyClaim.updateMany({ where: { companyId: fromId }, data: { companyId: keepId } }),
    db.company.update({
      where: { id: keepId },
      data: {
        about: fill(keep.about, from.about), website: fill(keep.website, from.website), email: fill(keep.email, from.email), phone: fill(keep.phone, from.phone), address: fill(keep.address, from.address),
        pinCode: fill(keep.pinCode, from.pinCode), logoUrl: fill(keep.logoUrl, from.logoUrl), gstin: fill(keep.gstin, from.gstin), domain: fill(keep.domain, from.domain), projectExperience: fill(keep.projectExperience, from.projectExperience),
        claimedById: keep.claimedById ?? from.claimedById, claimed: keep.claimed || from.claimed, claimedAt: keep.claimedAt ?? from.claimedAt,
        specializations: union(keep.specializations, from.specializations), capabilities: union(keep.capabilities, from.capabilities), certifications: union(keep.certifications, from.certifications),
        industries: union(keep.industries, from.industries), operatingLocations: union(keep.operatingLocations, from.operatingLocations),
      },
    }),
    // The merged record keeps its row (and its CIN, which is unique) but is removed from every public surface.
    db.company.update({ where: { id: fromId }, data: { active: false, marketplaceStatus: "unlisted", marketplaceSlug: null, excludedReason: `Merged into ${keep.name} (${keepId})`, featured: false } }),
  ]);
  await audit("company", keepId, "admin.merge", admin, { mergedFrom: fromId, mergedName: from.name });
  await audit("company", fromId, "admin.merged_into", admin, { keptId: keepId });
  if (from.marketplaceSlug) revalidatePath(`${MP}/companies/${from.marketplaceSlug}`);
  go(`${A}/duplicates`, { done: "1" });
}
