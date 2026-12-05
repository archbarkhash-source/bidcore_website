import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { manageableCompany } from "@/lib/marketplace/auth";
import { isConsultancyType, CONSULTANCY_MESSAGE } from "@/lib/marketplace/constants";
import { saveUpload, uploadsConfigured } from "@/lib/marketplace/storage";
import { UPLOAD_RULES, type UploadPurpose } from "@/lib/marketplace/upload-rules";

export const dynamic = "force-dynamic";

// A signed-in manager of the company uploads a logo or a brochure; the response is the path to save on the profile / listing. Nothing is stored in git or on the web server's disk.
const hits = new Map<string, number[]>();
function allow(key: string, max = 30, windowMs = 3600_000) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) return false;
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser().catch(() => null);
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  if (!uploadsConfigured()) return NextResponse.json({ error: "File upload is not available yet. Paste a web address instead.", unavailable: true }, { status: 503 });
  if (!allow(user.id)) return NextResponse.json({ error: "Too many uploads. Please try again later." }, { status: 429 });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload." }, { status: 400 });
  }
  const purpose = form.get("purpose") === "brochure" ? "brochure" : form.get("purpose") === "logo" ? "logo" : null;
  const companyId = typeof form.get("companyId") === "string" ? (form.get("companyId") as string) : "";
  const file = form.get("file");
  if (!purpose || !(file instanceof File)) return NextResponse.json({ error: "Choose a file." }, { status: 400 });
  if (file.size > UPLOAD_RULES[purpose as UploadPurpose].maxBytes) return NextResponse.json({ error: `The file is too large. Allowed: ${UPLOAD_RULES[purpose as UploadPurpose].label}.` }, { status: 400 });

  const company = await manageableCompany(user.id, user.email, companyId);
  if (!company) return NextResponse.json({ error: "You cannot manage this company." }, { status: 403 });
  if (isConsultancyType(company.type)) return NextResponse.json({ error: CONSULTANCY_MESSAGE }, { status: 403 });

  try {
    const result = await saveUpload(company.id, purpose, new Uint8Array(await file.arrayBuffer()));
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true, path: result.path });
  } catch (e) {
    console.error("[marketplace] upload failed:", (e as Error).message);
    return NextResponse.json({ error: "The upload failed. Please try again." }, { status: 500 });
  }
}
