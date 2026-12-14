import { Fragment } from "react";
import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import TenderConnectAction from "@/components/TenderConnectAction";
import EnquireButton from "@/components/EnquireButton";
import type { DirectoryCompany } from "@/lib/directory";
import VerifiedBadge from "@/components/VerifiedBadge";
import TenderConnectBadge from "@/components/TenderConnectBadge";
import { imageUrl } from "@/lib/company-profile-core";
import { typeLabel } from "@/lib/directory-core";
import Stars from "@/components/Stars";
import { summariesFor } from "@/lib/reviews";

// The rows of the company list (Houzz-style: picture, name, type and specialties, a line about the company, where it is). A visitor gets the contact MASKED and sees it
// blurred. With a typed search the rows come in groups (match_tier, see directory.ts) and each group has a heading. For a signed-in member the server sends the real phone and e-mail. The whole row links to the company page; "View profile" is the visible button for it.
const TIER_HEADINGS: Record<number, string> = {
  1: "Best match for your search",
  2: "Also relevant: matches part of your search",
  3: "Other contractors in this place",
};

export default async function ContractorCards({ items, member, tradeHref }: { items: DirectoryCompany[]; member: boolean; tradeHref?: (trade: string) => string }) {
  const value = member ? "break-all" : "select-none blur-[4px]";
  const ratings = await summariesFor(items.map((c) => c.slug));
  return (
    <ul className="mt-3 space-y-4">
      {items.map((c, i) => {
        const tier = c.match_tier ?? 0;
        const head = tier && tier !== (items[i - 1]?.match_tier ?? 0) ? TIER_HEADINGS[tier] : null;
        const tags = (c.trades.length > 0 ? c.trades : c.keywords).slice(0, 5);
        const place = [c.city, c.state].filter(Boolean).join(", ") + (c.pincode ? ` ${c.pincode}` : "");
        return (
          <Fragment key={c.slug}>
          {head && <li className="pt-2 text-xs font-bold uppercase tracking-wider text-slate-500 first:pt-0" aria-hidden>{head}</li>}
          <li className="relative flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4 transition hover:border-brand-accent/40 hover:shadow-sm sm:flex-row sm:p-5">
            <div className="h-28 w-full shrink-0 overflow-hidden rounded-md border border-slate-100 bg-gradient-to-br from-brand-navy to-slate-600 sm:h-32 sm:w-44">
              {c.cover_id || c.logo_id ? (
                // eslint-disable-next-line @next/next/no-img-element -- served from this site's database
                <img src={imageUrl((c.cover_id ?? c.logo_id)!)!} alt="" loading="lazy" className={c.cover_id ? "h-full w-full object-cover" : "h-full w-full bg-white object-contain p-3"} />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-4xl font-bold text-white/80" aria-hidden>
                  {c.name.trim().charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold text-brand-navy">
                <Link href={`/contractor/${c.slug}`} className="after:absolute after:inset-0 hover:underline">
                  {c.name}
                  {c.verified && <VerifiedBadge className="ml-2 align-middle" />}
                  {c.tcUser && <TenderConnectBadge className="ml-1.5 align-middle" />}
                </Link>
              </h2>
              {ratings[c.slug] && (
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                  <span className="font-semibold text-amber-600">{ratings[c.slug].average.toFixed(1)}</span>
                  <Stars value={ratings[c.slug].average} size={15} label={`${ratings[c.slug].average.toFixed(1)} out of 5 stars`} />
                  <span className="text-slate-700">
                    {ratings[c.slug].count} {ratings[c.slug].count === 1 ? "Review" : "Reviews"}
                  </span>
                </p>
              )}
              <p className="mt-0.5 text-sm text-slate-500">{c.type && typeLabel(c.type)}</p>
              {c.summary && <p className="mt-2 line-clamp-2 text-sm text-slate-600">{c.summary}</p>}
              {tags.length > 0 && (
                <p className="relative z-10 mt-2 flex flex-wrap gap-1.5">
                  {tags.map((t) =>
                    tradeHref ? (
                      <Link key={t} href={tradeHref(t)} rel="nofollow" className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600 hover:bg-brand-accent/10 hover:text-brand-accent">
                        {t}
                      </Link>
                    ) : (
                      <span key={t} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">
                        {t}
                      </span>
                    ),
                  )}
                </p>
              )}
              <div className="mt-3 space-y-1 text-xs text-slate-600">
                {place && (
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    {place}
                  </p>
                )}
                {c.contact?.available && c.contact.phone && (
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span aria-hidden={!member} className={value}>{c.contact.phone}</span>
                  </p>
                )}
                {c.contact?.available && c.contact.email && (
                  <p className="flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span aria-hidden={!member} className={value}>{c.contact.email}</span>
                  </p>
                )}
                {c.contact?.available && !member && <p className="font-medium text-brand-accent">Sign up free to view contact</p>}
              </div>
            </div>
            <div className="relative z-10 flex shrink-0 flex-col gap-2 sm:w-60 sm:self-center">
              <Link href={`/contractor/${c.slug}`} className="rounded-full border border-brand-navy px-4 py-2 text-center text-sm font-semibold text-brand-navy hover:bg-slate-50">
                View profile
              </Link>
              {c.can_enquire && (
                <>
                  <EnquireButton slug={c.slug} company={c.name} label="Send enquiry" className="w-full rounded-full bg-brand-accent px-4 py-2 text-sm font-semibold text-white hover:bg-brand-accent-light" />
                  <TenderConnectAction slug={c.slug} variant="card" />
                </>
              )}
            </div>
          </li>
          </Fragment>
        );
      })}
    </ul>
  );
}
