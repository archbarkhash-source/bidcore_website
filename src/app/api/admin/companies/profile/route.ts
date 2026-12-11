// The admin's editor for a directory company's logo, search keywords, coverage radius, products and services. Not for a company a member added.
//   GET ?id=<directory id>   POST {id, action, ...}   (see lib/company-profile-request.ts)
import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, isAdminCookie } from "@/lib/admin-auth";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { AdminError, adminAudit } from "@/lib/admin-tenders";
import { companyForProfile } from "@/lib/admin-companies";
import { readProfile } from "@/lib/company-profile";
import { MAX_PROFILE_REQUEST, applyProfileChange } from "@/lib/company-profile-request";

export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const isAdmin = (req: NextRequest) => isAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value);
const failed = (e: unknown) => (e instanceof AdminError ? json(e.status, { error: e.message }) : json(503, { error: "This is not available right now. Please try again." }));

export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return json(404, { error: "Not found" });
  try {
    const company = await companyForProfile(Number(new URL(req.url).searchParams.get("id")));
    return json(200, await readProfile(company.key));
  } catch (e) {
    return failed(e);
  }
}

export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return json(404, { error: "Not found" });
  if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return json(403, { error: "This request did not come from this website." });
  const raw = await req.text();
  if (raw.length > MAX_PROFILE_REQUEST) return json(413, { error: "The picture is too large." });
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: "The request is not valid JSON." });
  }
  try {
    const company = await companyForProfile(Number(body.id));
    const res = await applyProfileChange(company.key, body);
    if (res.status === 200) {
      await adminAudit("Admin", `company_${String(body.action)}`, null, null, { id: company.id, name: company.name });
      revalidatePath(`/contractor/${company.slug}`);
    }
    return json(res.status, res.body);
  } catch (e) {
    return failed(e);
  }
}
