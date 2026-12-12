import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import LinkTenderConnect from "@/components/LinkTenderConnect";
import WorkspaceConnect from "@/components/WorkspaceConnect";
import { formatDate } from "@/lib/bidcore-api";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";
import { workspaceOf } from "@/lib/tc-link";

export const metadata: Metadata = { title: "Tender Connect on the web", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const PRODUCT_NAMES: Record<string, string> = { "bidcore-tender-connect": "Tender Connect", "bidcore-india": "BidcoreAI India", "bidcore-takeoff-india": "Takeoff India", "bidcoreai-us": "BidcoreAI US", "bidcoreai-takeoff-us": "Takeoff US" };

// Tender Connect on the web. One sign-in (the bidcore.in account) reaches the website, this web workspace and, once linked, the installed program: they share one company account,
// so tenders, invitations and answers are the same everywhere. For now the web workspace shows the account, its connected programs and its tenders; creating tenders on the web is next.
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
      <h1 className="text-2xl font-bold text-brand-navy">Tender Connect on the web</h1>
      <p className="mt-1 text-sm text-slate-600">One sign-in for the website, the web workspace and the installed program.</p>
      {!data && <p className="mt-4 text-sm text-red-700">The workspace is not available right now. Please try again shortly.</p>}

      {data && data.accounts.length === 0 && (
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <section className="rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-slate-900">Start on the web</h2>
            <p className="mt-2 text-sm text-slate-600">Use Tender Connect from this browser with your bidcore.in sign-in. You can connect an installed program to the same account at any time.</p>
            <div className="mt-4">
              <WorkspaceConnect mode="start" label="Start my account" />
            </div>
          </section>
          <section className="rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-slate-900">I already use the installed program</h2>
            <p className="mt-2 text-sm text-slate-600">
              In the program, open <strong>Connect to the website</strong> and choose <strong>Show a code</strong>. Type it here. The code works once and expires in 15 minutes.
            </p>
            <LinkTenderConnect />
          </section>
        </div>
      )}

      {data?.accounts.map((a) => (
        <div key={a.id} className="mt-6 space-y-6">
          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              {a.name ?? "Your company"} <span className="text-sm font-normal text-slate-500">({a.role})</span>
            </h2>
            <div className="mt-3 rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">Connected programs</h3>
              {a.programs.length === 0 ? (
                <p className="mt-2 text-sm text-slate-600">No installed program is connected yet. Tenders you make here and in a connected program belong to this one account.</p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100 text-sm">
                  {a.programs.map((p, i) => (
                    <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span className="font-medium text-slate-800">
                        {PRODUCT_NAMES[p.product] ?? p.product} <span className="font-normal text-slate-500">on computer {p.computer}{p.appVersion ? `, version ${p.appVersion}` : ""}</span>
                      </span>
                      <span className="text-xs text-slate-500">{p.active ? "Active" : "Not active"} · last seen {formatDate(p.lastSeen)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {a.role === "owner" && (
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <p className="mb-2 text-sm text-slate-600">Connect an installed Tender Connect to this account:</p>
                  <WorkspaceConnect mode="code" label="Show a code for the program" />
                </div>
              )}
            </div>
          </section>

          <section>
            <h3 className="text-sm font-semibold text-slate-900">Tenders</h3>
            {a.tenders.length === 0 ? (
              <p className="mt-2 text-sm text-slate-600">
                No tender yet. Tenders published from a connected program show here with their invitations, answers and bids. Creating tenders on the web is the next part of this workspace.
              </p>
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
        </div>
      ))}

      <p className="mt-8 text-xs text-slate-500">
        New to Tender Connect?{" "}
        <Link href="/send-tender-invite" className="font-medium text-brand-accent hover:underline">
          See how it works
        </Link>
        .
      </p>
    </div>
  );
}
