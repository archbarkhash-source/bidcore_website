import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import NewTenderForm from "@/components/workspace/NewTenderForm";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";
import { TcError } from "@/lib/tc-gateway";
import { webContext } from "@/lib/tc-web";

export const metadata: Metadata = { title: "Create a tender | Tender Connect", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function NewTenderPage() {
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  if (!userId) redirect("/sign-in?product=tender-connect&next=%2Fworkspace%2Ftenders%2Fnew");
  const ctx = await webContext(userId).catch((e) => {
    if (e instanceof TcError && (e.code === "NO_PROFILE" || e.code === "NO_TRIAL")) redirect("/sign-in?product=tender-connect");
    throw e;
  });
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <p className="text-sm">
        <Link href="/workspace" className="text-brand-accent hover:underline">Tender Connect</Link> <span className="text-slate-400">/</span> New tender
      </p>
      <h1 className="mt-2 text-2xl font-bold text-brand-navy">Create a tender</h1>
      <p className="mt-1 text-sm text-slate-600">Describe the package of work. In the next step you choose the contractors to invite; they quote online, free of charge.</p>
      {ctx.mayWrite ? (
        <div className="mt-6">
          <NewTenderForm />
        </div>
      ) : (
        <p className="mt-6 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">Your free trial has ended, so new tenders cannot be created. You can still read your existing tenders.</p>
      )}
    </div>
  );
}
