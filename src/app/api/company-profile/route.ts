// A signed-in member's own logo, search keywords, coverage radius, products and services.
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sameOrigin } from "@/lib/admin-tenders-core";
import { readProfile } from "@/lib/company-profile";
import { MAX_PROFILE_REQUEST, applyProfileChange } from "@/lib/company-profile-request";
import { memberDirectorySlug } from "@/lib/directory";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** The signed-in member who has added a company, else why not. */
async function member(): Promise<{ userId: string } | NextResponse> {
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  if (!userId) return json(401, { error: "Please sign in first." });
  const company = await db.memberCompany.findUnique({ where: { userId }, select: { userId: true } });
  return company ? { userId } : json(404, { error: "Add your company details first." });
}

export async function GET() {
  const who = await member();
  if (who instanceof NextResponse) return who;
  try {
    return json(200, await readProfile(`member:${who.userId}`));
  } catch {
    return json(503, { error: "Your profile is not available right now." });
  }
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return json(403, { error: "This request did not come from this website." });
  const who = await member();
  if (who instanceof NextResponse) return who;
  const raw = await req.text();
  if (raw.length > MAX_PROFILE_REQUEST) return json(413, { error: "The picture is too large." });
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: "The request is not valid JSON." });
  }
  const res = await applyProfileChange(`member:${who.userId}`, body);
  const slug = res.status === 200 ? await memberDirectorySlug(who.userId) : null;
  if (slug) revalidatePath(`/contractor/${slug}`);
  return json(res.status, res.body);
}
