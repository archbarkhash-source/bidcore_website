"use client";

import Link from "next/link";
import { Eye, Send } from "lucide-react";
import { useSessionInfo } from "@/lib/use-session";

// The company's Tender Connect button. Only an existing Tender Connect user (a signed-in member with a Tender Connect account or free trial, or the admin) is offered
// "Invite on Tender Connect"; everyone else, and anyone while the page is still checking, sees "View on Tender Connect", which explains Tender Connect.
export function useCanInvite(): boolean {
  const { tcUser, admin } = useSessionInfo();
  return tcUser || admin;
}

export default function TenderConnectAction({ slug, variant }: { slug: string; variant: "card" | "panel" }) {
  const canInvite = useCanInvite();
  const href = `/send-tender-invite?company=${slug}`;
  const label = canInvite ? "Invite on Tender Connect" : "View on Tender Connect";
  if (variant === "card") {
    return (
      <Link href={href} className="flex items-center justify-center gap-1.5 rounded-full border border-orange-500 px-4 py-2 text-sm font-semibold text-orange-600 hover:bg-orange-50">
        {canInvite ? <Send className="h-3.5 w-3.5" aria-hidden /> : <Eye className="h-3.5 w-3.5" aria-hidden />} {label}
      </Link>
    );
  }
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">{canInvite ? "Invite this company to quote" : "See this company on Tender Connect"}</h2>
      <p className="mt-1 text-sm text-slate-600">
        {canInvite
          ? "With BidcoreAI Tender Connect you can invite listed companies to your tender, and they submit their quotation through Bidcore."
          : "Tender Connect is where builders and developers find contractors, ask for prequalification details and invite them to bid. See how it works."}
      </p>
      <Link href={href} className="mt-3 inline-block rounded-full bg-brand-accent px-5 py-2 text-sm font-semibold text-white hover:bg-brand-accent-light">
        {label}
      </Link>
    </section>
  );
}
