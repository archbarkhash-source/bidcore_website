// The company admin API. Only the signed-in admin (the same sign-in as the tender admin) may use it; everyone else gets "not found".
//   GET ?q=&letter=&type=&state=&city=&sort=&verified=  -> directory companies matching the search and filters, in that order (with each profile's completion %)
//   GET ?facets=1&state=  -> the categories, states and cities to filter by
//   POST     -> {action: create | update | show | hide | delete | remove | verify | unverify | tender_off | tender_on, id?, ...fields}   (same-site requests only)
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { ADMIN_COOKIE_NAME, isAdminCookie } from "@/lib/admin-auth";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { AdminError } from "@/lib/admin-tenders";
import { parseCompanyFilter, parseCompanyInput, parseVerificationNote } from "@/lib/admin-companies-core";
import { companyById, companyFacets, createCompany, deleteCompany, listCompanies, removeCompany, setCompanyListed, setCompanyVerified, setTenderHidden, updateCompany } from "@/lib/admin-companies";

export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const notFound = () => json(404, { error: "Not found" });
const adminOf = (req: NextRequest): string | null => (isAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value) ? "Admin" : null);

export async function GET(req: NextRequest) {
  if (!adminOf(req)) return notFound();
  try {
    const sp = new URL(req.url).searchParams;
    const v = sp.get("verified"); // "1" = verified only, "0" = not verified only, anything else = all
    // ?id=N -> that one company
    if (sp.get("id")) {
      const c = await companyById(Number(sp.get("id")));
      return json(200, { companies: c ? [c] : [], total: c ? 1 : 0 });
    }
    // ?facets=1[&state=] -> the categories, states and cities the filters offer
    if (sp.get("facets")) return json(200, await companyFacets(sp.get("state") ?? ""));
    // ?q= &letter= &type= &state= &city= &sort=
    return json(200, await listCompanies(parseCompanyFilter(sp), v === "1" ? true : v === "0" ? false : null));
  } catch {
    return json(503, { error: "The company list is not available right now." });
  }
}

export async function POST(req: NextRequest) {
  const admin = adminOf(req);
  if (!admin) return notFound();
  if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return json(403, { error: "This request did not come from this website." });
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return json(415, { error: "JSON expected." });
  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 20000) return json(413, { error: "The request is too large." });
    body = JSON.parse(text);
  } catch {
    return json(400, { error: "The request is not valid JSON." });
  }
  const action = typeof body.action === "string" ? body.action : "";
  try {
    const id = () => {
      const n = Number(body.id);
      if (!Number.isInteger(n) || n < 1) throw new AdminError(400, "BAD_ID", "Choose a company.");
      return n;
    };
    let company;
    if (action === "create" || action === "update") {
      const p = parseCompanyInput(body);
      if (!p.ok) return json(400, { error: p.message, field: p.field });
      company = action === "create" ? await createCompany(p.value, admin) : await updateCompany(id(), p.value, admin);
    } else if (action === "show" || action === "hide") {
      company = await setCompanyListed(id(), action === "show", admin);
    } else if (action === "delete") {
      company = await deleteCompany(id(), admin);
    } else if (action === "remove") {
      if (body.confirm !== true) return json(400, { error: "Confirm the removal first." });
      company = await removeCompany(id(), admin);
    } else if (action === "verify") {
      const n = parseVerificationNote(body.note);
      if (!n.ok) return json(400, { error: n.message, field: "note" });
      company = await setCompanyVerified(id(), true, n.note, admin);
    } else if (action === "unverify") {
      company = await setCompanyVerified(id(), false, null, admin);
    } else if (action === "tender_off" || action === "tender_on") {
      company = await setTenderHidden(id(), action === "tender_off", admin);
    } else {
      return json(400, { error: "Unknown action." });
    }
    try {
      revalidatePath(`/contractor/${company.slug}`);
      revalidatePath("/tenders/[slug]", "page");
    } catch {
      /* the public pages refresh by themselves within a few minutes */
    }
    return json(200, { ok: true, company });
  } catch (e) {
    if (e instanceof AdminError) return json(e.status, { error: e.message, code: e.code });
    return json(503, { error: "The change could not be saved right now. Please try again." });
  }
}
