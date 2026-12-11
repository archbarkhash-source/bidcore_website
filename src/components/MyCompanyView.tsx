import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import CompanyProfileEditor from "@/components/CompanyProfileEditor";
import ContactChoiceForm from "@/components/ContactChoiceForm";
import ListingSwitch from "@/components/ListingSwitch";
import ReceivedEnquiries from "@/components/ReceivedEnquiries";
import type { ReceivedEnquiry } from "@/lib/enquiry";
import type { ContactChoice } from "@/lib/directory-core";
import { profileStatus } from "@/lib/profile-status";

export interface MyCompanyProps {
  company: { companyName: string; companyType: string | null; city: string | null; state: string | null; trades: string[]; website: string | null; about: string | null; listed: boolean };
  contact: { contactName: string | null; designation: string | null } | null;
  user: { phone: string; email: string } | null;
  choice: ContactChoice;
  slug: string | null; // the public page, when the company is listed
  enquiries: ReceivedEnquiry[];
}

// The My Company page: the saved details and contact switches, with the profile's status beside them (above them on a phone).
export default function MyCompanyView({ company, contact, user, choice, slug, enquiries }: MyCompanyProps) {
  const { items, percent } = profileStatus(company, contact, Boolean(slug));
  const rows = [
    ["Company type", company.companyType],
    ["Location", [company.city, company.state].filter(Boolean).join(", ")],
    ["Contact person", [contact?.contactName, contact?.designation].filter(Boolean).join(", ")],
    ["Trades", company.trades.join(", ")],
    ["Website", company.website],
    ["About", company.about],
  ].filter((r): r is [string, string] => Boolean(r[1]));

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-slate-900">My Company</h1>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <aside aria-label="Profile status" className="rounded-lg border border-slate-200 bg-white p-5 lg:order-last">
          <div className="flex items-center justify-between text-sm">
            <h2 className="font-semibold text-slate-900">Profile completion</h2>
            <span className="font-bold text-brand-navy">{percent}%</span>
          </div>
          <div role="progressbar" aria-label="Profile completion" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-brand-accent" style={{ width: `${percent}%` }} />
          </div>

          <ul className="mt-4 space-y-2.5 text-sm">
            {items.map((item) => (
              <li key={item.label} className="flex items-center gap-2.5">
                {item.done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden /> : <Circle className="h-4 w-4 shrink-0 text-slate-300" aria-hidden />}
                <span className={item.done ? "text-slate-800" : "text-slate-500"}>
                  {item.label}
                  <span className="sr-only">{item.done ? " (done)" : " (missing)"}</span>
                </span>
                {!item.done && !item.bySwitch && (
                  <Link href="/add-company" className="ml-auto text-xs font-semibold text-brand-accent hover:underline">
                    Add
                  </Link>
                )}
              </li>
            ))}
          </ul>

          <ListingSwitch published={Boolean(slug)} />

          {slug && (
            <Link href={`/contractor/${slug}`} className="mt-3 block rounded-full bg-brand-accent px-5 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-accent-light">
              View my company profile
            </Link>
          )}
          <Link href="/add-company" className="mt-3 block rounded-full border border-slate-300 px-5 py-2.5 text-center text-sm font-semibold text-slate-700 hover:border-brand-navy hover:text-brand-navy">
            Edit details
          </Link>
        </aside>

        <div>
          <div className="rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-brand-navy">{company.companyName}</h2>
            <dl className="mt-4 space-y-3 text-sm">
              {rows.map(([label, value]) => (
                <div key={label} className="sm:flex sm:gap-4">
                  <dt className="shrink-0 text-slate-500 sm:w-32">{label}</dt>
                  <dd className="break-words text-slate-800">{value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <ReceivedEnquiries enquiries={enquiries} listed={Boolean(slug)} />

          {user && <ContactChoiceForm person={[contact?.contactName, contact?.designation].filter(Boolean).join(", ")} phone={user.phone} email={user.email} initial={choice} />}

          <div className="mt-4 rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="mb-1 text-sm font-semibold text-slate-900">Logo, search keywords, business details and products</h2>
            <p className="mb-4 text-xs text-slate-500">These show to everyone on your company page and help people find you when they search. Your GSTIN and Udyam number show only partly.</p>
            <CompanyProfileEditor endpoint="/api/company-profile" />
          </div>
        </div>
      </div>
    </div>
  );
}
