import Link from "next/link";
import { ExternalLink, FileText } from "lucide-react";
import { StatusBadge } from "@/components/TenderCard";
import ShareTender from "@/components/ShareTender";
import { SITE_URL, formatDate, type Tender, type TenderBidForm } from "@/lib/bidcore-api";
import TenderFacts from "@/components/TenderFacts";
import OpenInTenderConnect from "@/components/OpenInTenderConnect";
import { tenderFacts } from "@/lib/tender-facts";
import TenderContact from "@/components/TenderContact";
import PathTrail from "@/components/PathTrail";
import { tenderPath } from "@/lib/tender-search";
import type { TenderContactInfo } from "@/lib/tender-contact-core";

// The body of a tender page. The public page (/tenders/<slug>) and the admin's preview of a draft use this one component, so the preview is the page as it will look.
export default function TenderPageView({ t, contact, banner }: { t: Tender & { canonical_slug: string }; contact: TenderContactInfo | null; banner?: React.ReactNode }) {
  const next = `/tenders/${t.canonical_slug}`;
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      {banner}
      <PathTrail steps={tenderPath(t)} />

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <h1 className={`max-w-3xl font-bold leading-snug text-brand-navy ${t.title.length > 160 ? "text-lg sm:text-xl" : "text-2xl sm:text-3xl"}`}>{t.title}</h1>
        <div className="flex items-center gap-3">
          <StatusBadge tender={t} />
          <ShareTender url={`${SITE_URL}${next}`} title={t.title} />
        </div>
      </div>
      {t.amendment_count > 0 && (
        <p className="mt-2 inline-block rounded-md bg-amber-50 px-3 py-1 text-sm text-amber-800">
          Amended {t.amendment_count} time{t.amendment_count === 1 ? "" : "s"}
          {t.amended_at ? `, last on ${formatDate(t.amended_at)}` : ""}. Check the latest details before you quote.
        </p>
      )}

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <ScopeSection summary={t.summary} />

          {t.eligibility && (
            <section>
              <h2 className="text-lg font-semibold text-slate-900">Eligibility requirements</h2>
              <p className="mt-2 whitespace-pre-line text-slate-600">{t.eligibility}</p>
            </section>
          )}

          {/* A tender submitted on its own portal uses that portal's forms, so none is described here. */}
          {t.bid_form && !t.etender_url && !t.official_url && <BidFormSection form={t.bid_form} />}

          <section id="documents" className="scroll-mt-24">
            <h2 className="text-lg font-semibold text-slate-900">Tender documents</h2>
            {t.documents && t.documents.length > 0 ? (
              <>
                <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                  {t.documents.map((d) => (
                    <li key={d.id} className="flex items-center gap-3 px-4 py-3 text-sm text-slate-700">
                      <FileText className="h-4 w-4 text-slate-400" />
                      <span className="flex-1">{d.name}</span>
                      {d.type && <span className="text-xs text-slate-400">{d.type}</span>}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-sm text-slate-500">File names only. Get the documents from the publisher or the official tender portal.</p>
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-500">
                Find tender documents on the tender&apos;s own portal.
              </p>
            )}
            {t.required_documents && t.required_documents.length > 0 && (
              <div className="mt-4">
                <h3 className="text-sm font-semibold text-slate-800">Documents your quotation must include</h3>
                <ul className="mt-1 list-disc pl-5 text-sm text-slate-600">
                  {t.required_documents.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <TenderFacts groups={tenderFacts(t)} />

          {contact && <TenderContact contact={contact} />}

          {t.status === "open" ? (
            <div className="space-y-2.5 rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-sm font-medium text-slate-800">How to bid</p>
              <p className="text-sm text-slate-500">
                {t.etender_url || t.official_url
                  ? "Submit your bid on the tender's own portal. Quotations are not collected on this page."
                  : "Quotations are not collected on this page. Check the tender details for how the publisher accepts bids."}
              </p>
              {t.etender_url && (
                <a
                  href={t.etender_url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="flex items-center justify-center gap-1.5 rounded-full bg-brand-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-accent-light"
                >
                  Open the e-tender portal <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              {t.official_url && t.official_url !== t.etender_url && (
                <a
                  href={t.official_url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className={
                    t.etender_url
                      ? "flex items-center justify-center gap-1.5 text-sm font-medium text-slate-700 hover:text-brand-accent"
                      : "flex items-center justify-center gap-1.5 rounded-full bg-brand-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-accent-light"
                  }
                >
                  Open the official tender page <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              <div className="flex justify-center">
                <OpenInTenderConnect target={{ kind: "tender", slug: t.canonical_slug }} />
              </div>
              <div className="border-t border-slate-100 pt-3 text-center text-sm text-slate-500">
                Want to be invited to tenders?{" "}
                <Link href="/add-company" className="font-medium text-brand-accent hover:underline">
                  Add your company
                </Link>
              </div>
            </div>
          ) : (
            <p className="rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
              This tender is closed to new quotations.{" "}
              <Link href="/tenders" className="font-medium text-brand-accent hover:underline">
                Browse open tenders
              </Link>
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}

function ScopeSection({ summary }: { summary: string | null }) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-slate-900">Scope of work</h2>
      <p className="mt-2 whitespace-pre-line text-slate-600">{summary || "No scope of work is given for this tender."}</p>
    </section>
  );
}

function BidFormSection({ form }: { form: TenderBidForm }) {
  const parts = [
    form.base_bid ? "a priced base bid" : "a lump-sum amount",
    form.line_items.length > 0 && `${form.line_items.length} priced line item${form.line_items.length === 1 ? "" : "s"}`,
    form.alternates.length > 0 && `${form.alternates.length} alternate${form.alternates.length === 1 ? "" : "s"}`,
    form.questions.length > 0 && `${form.questions.length} question${form.questions.length === 1 ? "" : "s"}`,
  ].filter(Boolean);

  return (
    <section>
      <h2 className="text-lg font-semibold text-slate-900">Quotation form</h2>
      <p className="mt-2 text-slate-600">
        The publisher asks bidders for {parts.join(", ")}.
      </p>
    </section>
  );
}
