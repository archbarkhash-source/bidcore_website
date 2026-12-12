"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";

// The path at the top of every page ("Home > Products > Scale"). The home page needs none, and the pages listed in OWN_PATH show a fuller one of their own.
const OWN_PATH = [/^\/$/, /^\/contractor\//, /^\/tenders(\/|$)/, /^\/companies\//, /^\/states\/./, /^\/(professionals|equipment)\/./, /^\/invite\//, /^\/specialty-contractors\/./, /^\/award-results\/./];
// Parts of an address that have no page of their own to go back to.
const NO_PAGE = new Set(["/software", "/companies", "/admin"]);

const words = (segment: string) => segment.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());

export default function Breadcrumbs({ labels }: { labels: Record<string, string> }) {
  const path = usePathname() ?? "/";
  if (OWN_PATH.some((re) => re.test(path))) return null;
  const parts = path.split("/").filter(Boolean);
  const crumbs = parts
    .map((segment, i) => {
      const href = `/${parts.slice(0, i + 1).join("/")}`;
      return { href, label: labels[href] ?? words(segment) };
    })
    .filter((c) => c.href === path || !NO_PAGE.has(c.href));

  return (
    <nav aria-label="Breadcrumb" className="mx-auto max-w-7xl px-4 pt-3 sm:px-6">
      <ol className="flex flex-wrap items-center gap-1 text-xs text-slate-500">
        <li>
          <Link href="/" className="hover:text-brand-accent">
            Home
          </Link>
        </li>
        {crumbs.map((c, i) => (
          <Fragment key={c.href}>
            <ChevronRight className="h-3 w-3 text-slate-400" aria-hidden />
            <li>
              {i === crumbs.length - 1 ? (
                <span aria-current="page" className="text-slate-800">
                  {c.label}
                </span>
              ) : (
                <Link href={c.href} className="hover:text-brand-accent">
                  {c.label}
                </Link>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}
