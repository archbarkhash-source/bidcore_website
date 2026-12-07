import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import ContactChoiceForm from "@/components/ContactChoiceForm";
import { db } from "@/lib/db";
import { memberDirectorySlug } from "@/lib/directory";
import { readContactChoice } from "@/lib/member-contact";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

// The signed-in member's own saved company. A visitor, or a member who has not added one, goes to the Add company form.
export default async function MyCompanyPage() {
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  const company = userId ? await db.memberCompany.findUnique({ where: { userId } }) : null;
  if (!userId || !company) redirect("/add-company");
  const slug = await memberDirectorySlug(userId);
  const user = await db.user.findUnique({ where: { id: userId }, select: { phone: true, email: true } });
  const choice = await readContactChoice(userId);

  const rows = [
    ["Company type", company.companyType],
    ["Location", [company.city, company.state].filter(Boolean).join(", ")],
    ["Trades", company.trades.join(", ")],
    ["Website", company.website],
    ["About", company.about],
  ].filter((r): r is [string, string] => Boolean(r[1]));

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-slate-900">My Company</h1>

      <div className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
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

      {user && <ContactChoiceForm phone={user.phone} email={user.email} initial={choice} />}

      <p className="mt-4 text-sm text-slate-600">
        {slug
          ? "Your company is listed under Find Contractors."
          : company.listed
            ? "Your company is not in Find Contractors yet. Open Edit details and press Save company information."
            : "You chose not to show your company in Find Contractors."}
      </p>

      <div className="mt-4 flex flex-wrap gap-3">
        {slug && (
          <Link href={`/contractor/${slug}`} className="rounded-full bg-brand-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-accent-light">
            View public profile
          </Link>
        )}
        <Link href="/add-company" className="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:border-brand-navy hover:text-brand-navy">
          Edit details
        </Link>
      </div>
    </div>
  );
}
