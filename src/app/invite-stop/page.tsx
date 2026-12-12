import type { Metadata } from "next";
import { emailHash, optOutHashFromToken } from "@/lib/invite-hash";
import { optOut } from "@/lib/invites";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "No more e-mails | Bidcore", robots: { index: false, follow: false }, referrer: "no-referrer" };

// The link at the foot of an invitation e-mail. The token proves the link was made for that address, so nobody can opt out another person's address.
export default async function InviteStopPage({ searchParams }: { searchParams: Promise<{ e?: string; t?: string }> }) {
  const { e, t } = await searchParams;
  const secret = process.env.SESSION_SECRET || "bidcore";
  let state: "done" | "bad" | "error" = "bad";
  if (typeof e === "string" && typeof t === "string" && e.length < 200) {
    const hash = emailHash(e, secret);
    if (optOutHashFromToken(hash, t, secret)) {
      try {
        await optOut(hash);
        state = "done";
      } catch {
        state = "error";
      }
    }
  }
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
      <h1 className="text-2xl font-bold text-brand-navy">{state === "done" ? "You will not get these e-mails" : "This link did not work"}</h1>
      <p className="mt-3 text-slate-600">
        {state === "done"
          ? "Bidcore will not e-mail you invitations to Tender Connect, or reminders to complete a profile, again."
          : state === "error"
            ? "We could not save your choice just now. Please open the link again in a few minutes."
            : "The link is incomplete or has been changed. Use the link in the e-mail you received."}
      </p>
    </div>
  );
}
