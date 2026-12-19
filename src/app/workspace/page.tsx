import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import LinkTenderConnect from "@/components/LinkTenderConnect";
import WorkspaceConnect from "@/components/WorkspaceConnect";
import { formatDate } from "@/lib/bidcore-api";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";
import { TcError } from "@/lib/tc-gateway";
import { workspaceOf } from "@/lib/tc-link";
import { listTenders, webContext, type WebContext } from "@/lib/tc-web";

export const metadata: Metadata = { title: "Tender Connect on the web", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const PRODUCT_NAMES: Record<string, string> = { "bidcore-tender-connect": "Tender Connect", "bidcore-india": "BidcoreAI India", "bidcore-takeoff-india": "Takeoff India", "bidcoreai-us": "BidcoreAI US", "bidcoreai-takeoff-us": "Takeoff US" };

// Tender Connect on the web: create a tender, invite companies from the Bidcore directory, read their quotations. The same company account is used by the installed program.
export default async function WorkspacePage() {
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  if (!userId) redirect("/sign-in?product=tender-connect&intent=publish&next=%2Fworkspace");

  let ctx: WebContext | null = null;
  let problem: TcError | null = null;
  try {
    ctx = await webContext(userId);
  } catch (e) {
    if (e instanceof TcError) problem = e;
    else throw e;
  }
  if (problem?.code === "NO_PROFILE" || problem?.code === "NO_TRIAL") redirect("/sign-in?product=tender-connect");
  const tenders = ctx ? await listTenders(ctx).catch(() => []) : [];
  const account = await workspaceOf(userId).then((d) => d.accounts[0] ?? null).catch(() => null);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Tender Connect</h1>
          <p className="mt-1 text-sm text-slate-600">{ctx ? `${ctx.companyName}: create a tender, invite contractors from the Bidcore directory and compare their quotations.` : "Create a tender, invite contractors and compare their quotations."}</p>
        </div>
        {ctx?.mayWrite && (
          <Link href="/workspace/tenders/new" className="rounded-full bg-brand-accent px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-accent-light">
            Create a tender
          </Link>
        )}
      </div>

      {problem && !ctx && <p className="mt-4 text-sm text-red-700">{problem.message}</p>}
      {ctx && ctx.trialEndsAt && (
        <p className={`mt-4 rounded-md px-3 py-2 text-sm ${ctx.mayWrite ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
          {ctx.mayWrite ? `Your free trial runs until ${formatDate(ctx.trialEndsAt)}.` : `Your free trial ended on ${formatDate(ctx.trialEndsAt)}. You can still read your tenders; request a subscription to create new ones.`}
        </p>
      )}

      <section className="mt-8">
        <h2 className="text-sm font-semibold text-slate-900">Your tenders</h2>
        {tenders.length === 0 ? (
          <div className="mt-3 rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm text-slate-600">No tender yet. Create your first one, then invite contractors to quote.</p>
            {ctx?.mayWrite && (
              <Link href="/workspace/tenders/new" className="mt-4 inline-block rounded-full bg-brand-accent px-5 py-2 text-sm font-semibold text-white hover:bg-brand-accent-light">
                Create a tender
              </Link>
            )}
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2">Tender</th>
                  <th className="px-3 py-2">Last date</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Invited</th>
                  <th className="px-3 py-2">Answered</th>
                  <th className="px-3 py-2">Quotes</th>
                </tr>
              </thead>
              <tbody>
                {tenders.map((t) => (
                  <tr key={t.id} className="border-t border-slate-100">
                    <td className="px-3 py-2 font-medium">
                      <Link href={`/workspace/tenders/${t.id}`} className="text-brand-accent hover:underline">
                        {t.title}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">{t.dueAt ? formatDate(t.dueAt) : "-"}</td>
                    <td className="px-3 py-2 capitalize">{t.status}</td>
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

      {/* the desktop programs are paused: this is shown only to an account that already has a connected program */}
      {account && account.programs.length > 0 && (
      <details className="mt-10 rounded-lg border border-slate-200 bg-white p-4 text-sm">
        <summary className="cursor-pointer font-medium text-slate-700">Computers connected to this account</summary>
        <div className="mt-3 space-y-4 text-slate-600">
          {account && account.programs.length > 0 && (
            <ul className="divide-y divide-slate-100">
              {account.programs.map((p, i) => (
                <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="font-medium text-slate-800">
                    {PRODUCT_NAMES[p.product] ?? p.product} <span className="font-normal text-slate-500">on computer {p.computer}{p.appVersion ? `, version ${p.appVersion}` : ""}</span>
                  </span>
                  <span className="text-xs text-slate-500">{p.active ? "Active" : "Not active"} · last seen {formatDate(p.lastSeen)}</span>
                </li>
              ))}
            </ul>
          )}
          {account?.role === "owner" ? (
            <div>
              <p className="mb-2">Connect an installed Tender Connect to this account, so its tenders show here:</p>
              <WorkspaceConnect mode="code" label="Show a code for the program" />
            </div>
          ) : (
            <div>
              <p className="mb-2">Already use the installed program? In the program choose <strong>Connect to the website</strong>, then <strong>Show a code</strong>, and type the code here.</p>
              <LinkTenderConnect />
            </div>
          )}
        </div>
      </details>
      )}
    </div>
  );
}
