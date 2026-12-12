import type { Metadata } from "next";
import InviteToTenderConnect from "@/components/InviteToTenderConnect";

export const metadata: Metadata = { title: "Invite your network to Tender Connect | Bidcore", description: "Invite contractors, suppliers and builders you work with to create a free profile on Bidcore Tender Connect, by WhatsApp, LinkedIn, e-mail or a link." };

export default function InvitePage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">Invite your network to Tender Connect</h1>
      <p className="mt-2 text-slate-600">
        Don&apos;t see a contractor, supplier or developer you work with? Invite them to create a free profile on Tender Connect, so you can find them, send them tenders and receive their quotations.
      </p>
      <div className="mt-8">
        <InviteToTenderConnect />
      </div>
    </div>
  );
}
