import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import JsonLd, { breadcrumbLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/bidcore-api";
import { awardBySlug } from "@/lib/awards";
import { OUTCOME_LABEL, TENDER_TYPE_LABEL, againstEstimate, awardValueText, overLowest } from "@/lib/awards-core";
import { getDirectoryCompany } from "@/lib/directory";

export const revalidate = 300;

const day = (d: string | null) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : null);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = await awardBySlug((await params).slug);
  if (!a) return { title: "Tender result not found", robots: { index: false, follow: false } };
  const where = [a.city, a.state].filter(Boolean).join(", ");
  const description =
    a.outcome === "cancelled"
      ? `${a.title}${where ? `, ${where}` : ""}: the tender by ${a.authority} was cancelled or re-tendered.`
      : `${a.title}${where ? `, ${where}` : ""}: awarded to ${a.awarded_to} by ${a.authority}${a.award_value !== null ? ` for ${awardValueText(a.award_value)}` : ""}${a.bids.length ? `, from ${a.bids.length} bids` : ""}.`;
  const title = a.outcome === "cancelled" ? `${a.title} | Tender Result | Bidcore` : `${a.title} | Awarded to ${a.awarded_to} | Bidcore`;
  return { title: title.slice(0, 160), description, alternates: { canonical: `/award-results/${a.slug}` }, openGraph: { title: a.title, description, type: "article", siteName: "Bidcore", locale: "en_IN" } };
}

export default async function AwardResultPage({ params }: { params: Promise<{ slug: string }> }) {
  const a = await awardBySlug((await params).slug);
  if (!a) notFound();
  const company = a.company_slug ? await getDirectoryCompany(a.company_slug) : null;
  const against = againstEstimate(a.estimated_value, a.award_value);
  const where = [a.city, a.state].filter(Boolean).join(", ");
  const lowest = a.bids.find((b) => b.amount !== null)?.amount ?? null;
  const cancelled = a.outcome === "cancelled";
  const details: [string, React.ReactNode][] = [
    [a.tender_type === "private" ? "Tender floated by" : "Department", a.authority],
    ["Place", where || "Not stated"],
    ["Category", a.category ?? "Not stated"],
    ["Tender / NIT number", a.reference_no ?? "Not stated"],
    ["Estimated value", awardValueText(a.estimated_value)],
    ["Result date", day(a.award_date) ?? "Not stated"],
    ["Time to complete", a.completion_period ?? "Not stated"],
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <JsonLd
        data={[
          breadcrumbLd(SITE_URL, [
            { name: "Home", path: "/" },
            { name: "Tender Award Results", path: "/award-results" },
            { name: a.title, path: `/award-results/${a.slug}` },
          ]),
          { "@context": "https://schema.org", "@type": "WebPage", name: a.title, url: `${SITE_URL}/award-results/${a.slug}`, dateModified: a.updated_at },
        ]}
      />
      <nav aria-label="Breadcrumb" className="text-sm text-slate-500">
        <Link href="/" className="hover:text-brand-accent">
          Home
        </Link>{" "}
        &gt;{" "}
        <Link href="/award-results" className="hover:text-brand-accent">
          Tender Award Results
        </Link>
      </nav>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">{TENDER_TYPE_LABEL[a.tender_type]}</span>
        <span className={`rounded-full px-2.5 py-0.5 font-medium ${cancelled ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700"}`}>{OUTCOME_LABEL[a.outcome]}</span>
      </div>
      <h1 className="mt-2 text-2xl font-bold text-brand-navy sm:text-3xl">{a.title}</h1>

      {cancelled ? (
        <p className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">This tender was cancelled or re-tendered. No contract was awarded on this notice.</p>
      ) : (
        <section aria-label="Result" className="mt-5 grid gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-3">
          <div className="bg-white p-4">
            <p className="text-xs text-slate-500">{a.outcome === "l1" ? "Lowest bidder (L1)" : "Winner"}</p>
            <p className="mt-0.5 font-semibold text-slate-900">
              {company?.ok ? (
                <Link href={`/contractor/${company.data.slug}`} className="text-brand-accent hover:underline">
                  {a.awarded_to}
                </Link>
              ) : (
                a.awarded_to
              )}
            </p>
          </div>
          <div className="bg-white p-4">
            <p className="text-xs text-slate-500">Contract value</p>
            <p className="mt-0.5 font-semibold text-slate-900">{awardValueText(a.award_value)}</p>
            {against && <p className="text-xs text-slate-500">{against}</p>}
          </div>
          <div className="bg-white p-4">
            <p className="text-xs text-slate-500">Bids received</p>
            <p className="mt-0.5 font-semibold text-slate-900">{a.bids.length || a.bidders || "Not stated"}</p>
          </div>
        </section>
      )}

      {a.bids.length > 0 && (
        <section className="mt-8" aria-labelledby="bids">
          <h2 id="bids" className="text-lg font-semibold text-slate-900">
            Bids received
          </h2>
          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-2 font-medium">Rank</th>
                  <th className="px-4 py-2 font-medium">Company</th>
                  <th className="px-4 py-2 text-right font-medium">Quoted amount</th>
                  <th className="px-4 py-2 text-right font-medium">Against lowest</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {a.bids.map((b, i) => (
                  <tr key={`${b.company}-${i}`} className={i === 0 && !cancelled ? "bg-emerald-50/50" : ""}>
                    <td className="px-4 py-2 font-medium text-slate-700">L{i + 1}</td>
                    <td className="px-4 py-2 text-slate-900">{b.company}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-slate-900">{awardValueText(b.amount)}</td>
                    <td className="px-4 py-2 text-right text-xs text-slate-500">{overLowest(b.amount, lowest)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="mt-8" aria-labelledby="details">
        <h2 id="details" className="text-lg font-semibold text-slate-900">
          Tender details
        </h2>
        <dl className="mt-3 grid gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-2">
          {details.map(([k, v]) => (
            <div key={k} className="bg-white p-4">
              <dt className="text-xs text-slate-500">{k}</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {a.summary && <p className="mt-6 whitespace-pre-line text-slate-700">{a.summary}</p>}

      {a.source_url && (
        <p className="mt-4 text-sm">
          <a href={a.source_url} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-brand-accent hover:underline">
            See the result at the source
          </a>
        </p>
      )}

      <div className="mt-8 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-brand-navy">Win work like this</h2>
        <p className="mt-1 text-sm text-slate-600">Browse the open tenders, or add your company to the Bidcore directory so builders and contractors can find and invite you.</p>
        <div className="mt-3 flex flex-wrap gap-3">
          <Link href="/tenders" className="rounded-full bg-brand-accent px-5 py-2 text-sm font-semibold text-white hover:bg-brand-accent-light">
            Open tenders
          </Link>
          <Link href="/add-company" className="rounded-full border border-slate-300 px-5 py-2 text-sm font-semibold text-slate-800 hover:border-brand-navy">
            Add your company free
          </Link>
        </div>
      </div>
      <p className="mt-6 text-xs text-slate-500">
        Published by Bidcore from the award notice or result. Check the source before relying on a figure.{" "}
        <Link href="/award-results" className="font-medium text-brand-accent hover:underline">
          All tender award results
        </Link>
      </p>
    </div>
  );
}
