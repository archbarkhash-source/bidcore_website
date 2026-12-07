import Link from "next/link";
import { db } from "@/lib/db";
import { TENDER_CONNECT_DEMO } from "@/lib/app-links";

// Invitations are sent from the Tender Connect software; this website has no way to send one, so the page says where to do it.
export default async function SendBidInvitePage({
  searchParams,
}: {
  searchParams: Promise<{ company?: string }>;
}) {
  const { company: companySlug } = await searchParams;
  const company = companySlug
    ? await db.company.findFirst({ where: { slug: companySlug, active: true }, select: { slug: true, name: true } })
    : null;

  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">Send Tender Invite</h1>
      <p className="mt-2 text-slate-600">
        Invitations are sent from the Tender Connect software. Create your tender there, find{" "}
        {company ? <span className="font-medium text-brand-navy">{company.name}</span> : "the company"} in the Bidcore directory and send the invitation.
        The company answers and quotes online.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href={TENDER_CONNECT_DEMO} className="rounded-full bg-brand-accent px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-accent-light">
          Request a Demo
        </Link>
        <Link href="/contractors" className="rounded-full border border-slate-300 px-6 py-2.5 text-sm font-semibold text-slate-700 hover:border-slate-400">
          Find Contractors
        </Link>
      </div>
    </div>
  );
}
