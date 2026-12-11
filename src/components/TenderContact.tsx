import Link from "next/link";
import { Building2, Globe, Mail, Phone, User } from "lucide-react";
import type { TenderContactInfo } from "@/lib/tender-contact-core";

// "Contact for this tender" on a tender page: the publisher, shown to every viewer.
export default function TenderContact({ contact: c }: { contact: TenderContactInfo }) {
  return (
    <section aria-label="Contact for this tender" className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">Contact for this tender</h2>
      <ul className="mt-3 space-y-2 text-sm text-slate-700">
        {c.company && (
          <li className="flex items-start gap-2">
            <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span>
              {c.companySlug ? (
                <Link href={`/contractor/${c.companySlug}`} className="font-medium text-brand-accent hover:underline">
                  {c.company}
                </Link>
              ) : (
                <span className="font-medium">{c.company}</span>
              )}
              {c.about && <span className="block text-xs text-slate-500">{c.about}</span>}
            </span>
          </li>
        )}
        {c.name && (
          <li className="flex items-center gap-2">
            <User className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{[c.name, c.designation].filter(Boolean).join(", ")}</span>
          </li>
        )}
        {c.email && (
          <li className="flex items-center gap-2">
            <Mail className="h-4 w-4 shrink-0 text-slate-400" />
            <a href={`mailto:${c.email}`} className="break-all hover:text-brand-accent">
              {c.email}
            </a>
          </li>
        )}
        {c.phone && (
          <li className="flex items-center gap-2">
            <Phone className="h-4 w-4 shrink-0 text-slate-400" />
            <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="hover:text-brand-accent">
              {c.phone}
            </a>
          </li>
        )}
        {c.website && (
          <li className="flex items-center gap-2">
            <Globe className="h-4 w-4 shrink-0 text-slate-400" />
            <a href={c.website} target="_blank" rel="noopener noreferrer nofollow" className="break-all hover:text-brand-accent">
              {c.website.replace(/^https?:\/\//, "")}
            </a>
          </li>
        )}
      </ul>
      {c.fromProfile && <p className="mt-3 text-xs text-slate-400">From the company&apos;s Bidcore profile. Confirm the contact before you send documents or money.</p>}
    </section>
  );
}
