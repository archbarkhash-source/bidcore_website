import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import PocManager from "@/components/PocManager";
import { verificationOn } from "@/lib/contact-verify";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My contacts", robots: { index: false, follow: false } };

// The points of contact of the signed-in member's company, and the verification of their e-mail and mobile number. Not there at all until contact verification is switched on.
export default async function MyContactsPage() {
  if (!verificationOn()) notFound();
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  if (!userId) redirect("/login?next=%2Fmy-contacts");
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link href="/my-company" className="text-sm text-slate-600 hover:text-brand-navy">
        &larr; My Company
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">My contacts</h1>
      <p className="mt-2 text-sm text-slate-600">
        The people buyers and builders can reach. Each e-mail address and mobile number is verified on its own, and only what is verified is shown. A contact that is not verified yet stays here, marked
        Verification Pending, and nobody else sees it. A department is optional.
      </p>
      <div className="mt-6">
        <PocManager />
      </div>
    </div>
  );
}
