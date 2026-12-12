import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import TenderDetail from "@/components/workspace/TenderDetail";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";
import { TcError } from "@/lib/tc-gateway";
import { getTender, webContext } from "@/lib/tc-web";

export const metadata: Metadata = { title: "Tender | Tender Connect", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function TenderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  if (!userId) redirect(`/sign-in?product=tender-connect&next=${encodeURIComponent(`/workspace/tenders/${id}`)}`);
  const ctx = await webContext(userId).catch((e) => {
    if (e instanceof TcError && (e.code === "NO_PROFILE" || e.code === "NO_TRIAL")) redirect("/sign-in?product=tender-connect");
    throw e;
  });
  const tender = await getTender(ctx, id);
  if (!tender) notFound();
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <p className="text-sm">
        <Link href="/workspace" className="text-brand-accent hover:underline">Tender Connect</Link> <span className="text-slate-400">/</span> {tender.title}
      </p>
      <TenderDetail initial={tender} mayWrite={ctx.mayWrite} />
    </div>
  );
}
