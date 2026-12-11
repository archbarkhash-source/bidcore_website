import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import type { DirectoryCompany } from "@/lib/directory";
import { imageUrl } from "@/lib/company-profile-core";

// The cards of the company list. A visitor gets the contact MASKED and sees it blurred. For a signed-in member the server sends the real phone and e-mail.
export default function ContractorCards({ items, member }: { items: DirectoryCompany[]; member: boolean }) {
  const value = member ? "break-all" : "select-none blur-[4px]";
  return (
    <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((c) => (
        <Link key={c.slug} href={`/contractor/${c.slug}`} className="rounded-lg border border-slate-200 bg-white p-5 transition hover:border-brand-accent/40 hover:shadow-sm">
          <div className="flex items-start gap-3">
            {c.logo_id && (
              // eslint-disable-next-line @next/next/no-img-element -- served from this site's database
              <img src={imageUrl(c.logo_id)!} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded border border-slate-100 object-contain" />
            )}
            <div className="min-w-0">
              <h2 className="font-semibold text-brand-navy">{c.name}</h2>
              {c.type && <p className="mt-0.5 text-sm text-slate-500">{c.type}</p>}
            </div>
          </div>
          {(c.city || c.state) && (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              {[c.city, c.state].filter(Boolean).join(", ")}
            </p>
          )}
          {(c.keywords.length > 0 || c.trades.length > 0) && <p className="mt-2 line-clamp-1 text-xs text-slate-500">{(c.keywords.length > 0 ? c.keywords : c.trades).join(" · ")}</p>}
          {c.contact?.available && (
            <div className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
              {c.contact.phone && (
                <p className="flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span aria-hidden={!member} className={value}>{c.contact.phone}</span>
                </p>
              )}
              {c.contact.email && (
                <p className="mt-1 flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span aria-hidden={!member} className={value}>{c.contact.email}</span>
                </p>
              )}
              {!member && <p className="mt-2 font-medium text-brand-accent">Sign up free to view contact</p>}
            </div>
          )}
        </Link>
      ))}
    </div>
  );
}
