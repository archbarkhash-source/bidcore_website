import { Fragment } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { PathStep } from "@/lib/tender-search";

// A path at the top of a page ("Home > Roads > Pune > Reference"). The first step is always Home; each step with an address is a search or page to go back to.
export default function PathTrail({ steps, className = "" }: { steps: PathStep[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-1 text-sm text-slate-500">
        <li>
          <Link href="/" className="hover:text-brand-accent">
            Home
          </Link>
        </li>
        {steps.map((s, i) => (
          <Fragment key={`${i}-${s.label}`}>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
            <li className="min-w-0">
              {s.href && i < steps.length - 1 ? (
                <Link href={s.href} className="hover:text-brand-accent">
                  {s.label}
                </Link>
              ) : (
                <span aria-current="page" className="break-words text-slate-800">
                  {s.label}
                </span>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}
