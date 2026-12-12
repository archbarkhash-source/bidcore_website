import { NextRequest } from "next/server";
import { withMember } from "@/lib/tc-web-http";
import { searchDirectory } from "@/lib/tc-web";

export const dynamic = "force-dynamic";

// Directory companies to invite: GET ?q=name or city&trade=...&state=... (company cards only; no e-mail address leaves the server).
export const GET = (req: NextRequest) => {
  const sp = req.nextUrl.searchParams;
  return withMember(req, async () => ({ companies: await searchDirectory(sp.get("q") ?? "", sp.get("trade") ?? "", sp.get("state") ?? "") }));
};
