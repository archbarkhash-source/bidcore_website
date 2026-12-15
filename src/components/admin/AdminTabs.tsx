import Link from "next/link";

// The admin's screens. One sign-in covers all of them.
const TABS = [
  { href: "/admin", label: "Home" },
  { href: "/admin/acquisition", label: "Acquisition" },
  { href: "/admin/outreach", label: "Outreach" },
  { href: "/admin/tenders", label: "Tenders" },
  { href: "/admin/awards", label: "Award results" },
  { href: "/admin/companies", label: "Companies" },
  { href: "/admin/profiles", label: "Profile completion" },
  { href: "/admin/verification", label: "Company verification" },
  { href: "/admin/reviews", label: "Reviews" },
  { href: "/admin/tender-connect-users", label: "Tender Connect users" },
];

export default function AdminTabs({ current }: { current: string }) {
  return (
    <nav aria-label="Admin sections" className="mt-4 flex gap-1 border-b border-slate-200">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.href === current ? "page" : undefined}
          className={`-mb-px border-b-2 px-3 py-2 text-sm ${t.href === current ? "border-slate-900 font-semibold text-slate-900" : "border-transparent text-slate-500 hover:text-slate-900"}`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
