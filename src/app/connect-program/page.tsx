import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import LinkTenderConnect from "@/components/LinkTenderConnect";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";

export const metadata: Metadata = { title: "Connect Tender Connect for Windows", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Connects the installed Tender Connect to this member's Bidcore.in account (the code comes from the program's Connect to the website screen). Independent of the web app, which is
// switched off for now: invitations sent to this company then also arrive inside the program.
export default async function ConnectProgramPage() {
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  if (!userId) redirect("/login?next=%2Fconnect-program");
  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">Connect Tender Connect for Windows</h1>
      <p className="mt-2 text-slate-600">
        In the program, open the screen that connects it to the website and ask for a code. Type the code here. Tender invitations sent to your company on Bidcore.in then also arrive inside the program, with their documents and dates.
      </p>
      <LinkTenderConnect />
      <p className="mt-8 text-sm text-slate-500">
        <Link href="/products/tender-connect" className="font-medium text-brand-accent hover:underline">Tender Connect for Windows</Link>
      </p>
    </div>
  );
}
