import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { revealDirectoryContact } from "@/lib/directory";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";
import { ADMIN_COOKIE_NAME, isAdminCookie } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

// Contact details of a Bidcore directory company, for signed-in members and for the signed-in website admin. They never ship in the public page: the page shows a masked copy, and this
// route reads the real one from the directory table and records the opening.
export async function GET(req: NextRequest) {
  const jar = await cookies();
  const userId = readSessionUserId(jar.get(SESSION_COOKIE)?.value);
  const admin = isAdminCookie(jar.get(ADMIN_COOKIE_NAME)?.value);
  if (!userId && !admin) return NextResponse.json({ error: "Sign up to view contact information." }, { status: 401 });
  const slug = new URL(req.url).searchParams.get("slug");
  if (!slug) return NextResponse.json({ error: "slug is required." }, { status: 400 });

  const res = await revealDirectoryContact(slug, userId ?? null);
  return res.ok ? NextResponse.json({ contact: res.contact }) : NextResponse.json({ error: res.message }, { status: res.status });
}
