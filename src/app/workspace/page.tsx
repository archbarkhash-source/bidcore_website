import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import LinkTenderConnect from "@/components/LinkTenderConnect";
import { formatDate } from "@/lib/bidcore-api";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";
import { workspaceOf } from "@/lib/tc-link";

export const metadata: Metadata = { title: "Tender Connect workspace", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// The first page of the Tender Connect web workspace: the signed-in member's company account and its tenders (read-only for now). The account is the one the installed
// Tender Connect uses; the member links it once with a code from the program.
export default async function WorkspacePage() {
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  if (!userId) redirect("/sign-in?product=tender-connect&intent=publish&next=%2Fworkspace");
  let data: Awaited<ReturnType<typeof workspaceOf>> | null = null;
  try {
    data = await workspaceOf(userId);
  } catch {
    data = null;
  }
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-brand-navy">Tender Connect workspace</h1>
      {!data && <p className="mt-4 text-sm text-red-700">The workspace is not available right now. Please try again shortly.</p>}
      {data && data.accounts.length === 0 && (
        <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900">Connect your Tender Connect program</h2>
          <p className="mt-2 text-sm text-slate-600">
            In the installed Tender Connect, open <strong>Connect to the website</strong> and choose <strong>Show a code</strong>. Type the code here. The code works once and
            expires in 15 minutes. Your tenders and the answers to your invitations then show on this page.
          </p>
          <LinkTenderConnect />
          <p className="mt-4 text-xs text-slate-500">
            Do not have the program yet?{" "}
            <Link href="/send-tender-invite" className="font-medium text-brand-accent hover:underline">
              See how Tender Connect works
            </Link>
            .
          </p>
        </section>
      )}
      {data?.accounts.map((a) => (
        <section key={a.id} className="mt-6">
          <h2 className="text-lg font-semibold text-slate-900">
            {a.name ?? "Your company"} <span className="text-sm font-normal text-slate-500">({a.role})</span>
          </h2>
          {a.tenders.length === 0 ? (
            <p className="mt-2 text-sm text-slate-600">No tender has been published from the program yet.</p>
          ) : (
            <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Tender</th>
                    <th className="px-3 py-2">Due</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Invited</th>
                    <th className="px-3 py-2">Answered</th>
                    <th className="px-3 py-2">Bids</th>
                  </tr>
                </thead>
                <tbody>
                  {a.tenders.map((t) => (
                    <tr key={t.id} className="border-t border-slate-100">
                      <td className="px-3 py-2 font-medium text-slate-900">{t.title}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{t.dueAt ? formatDate(t.dueAt) : "-"}</td>
                      <td className="px-3 py-2">{t.status}</td>
                      <td className="px-3 py-2">{t.invited}</td>
                      <td className="px-3 py-2">{t.answered}</td>
                      <td className="px-3 py-2">{t.bids}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
