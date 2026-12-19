"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";

// The admin's screens. One sign-in covers all of them. On a computer the sections are a row of tabs; on a phone there is no room for ten tabs, so a menu button opens them as a list.
const TABS = [
  { href: "/admin", label: "Home" },
  { href: "/admin/acquisition", label: "Acquisition" },
  { href: "/admin/outreach", label: "Outreach" },
  { href: "/admin/tenders", label: "Tenders" },
  { href: "/admin/awards", label: "Award results" },
  { href: "/admin/companies", label: "Companies" },
  { href: "/admin/profiles", label: "Profile completion" },
  { href: "/admin/verification", label: "Company verification" },
  { href: "/admin/contact-verification", label: "Contact verification" },
  { href: "/admin/seo", label: "SEO pages" },
  { href: "/admin/reviews", label: "Reviews" },
  { href: "/admin/tender-connect-users", label: "Tender Connect users" },
];

export default function AdminTabs({ current }: { current: string }) {
  const [open, setOpen] = useState(false);
  const here = TABS.find((t) => t.href === current)?.label ?? "Admin";
  return (
    <nav aria-label="Admin sections" className="mt-4">
      <div className="md:hidden">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="admin-menu"
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900"
        >
          <span>{here}</span>
          <span className="inline-flex items-center gap-1.5 text-slate-600">
            {open ? "Close" : "Menu"}
            {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
          </span>
        </button>
        {open && (
          <ul id="admin-menu" className="mt-2 overflow-hidden rounded-lg border border-slate-200 bg-white">
            {TABS.map((t) => (
              <li key={t.href} className="border-b border-slate-100 last:border-b-0">
                <Link
                  href={t.href}
                  onClick={() => setOpen(false)}
                  aria-current={t.href === current ? "page" : undefined}
                  className={`block px-4 py-3 text-sm ${t.href === current ? "bg-slate-50 font-semibold text-slate-900" : "text-slate-700 hover:bg-slate-50"}`}
                >
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="hidden gap-1 border-b border-slate-200 md:flex md:flex-wrap">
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
      </div>
    </nav>
  );
}
