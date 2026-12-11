"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSessionInfo } from "@/lib/use-session";

// The "Free Listing" tab on the right edge of the page. Not shown on the pages where a person is already listing, signing in or administering, to the admin,
// or to a member who has added their company.
const NOT_ON = /^\/(free-listing|add-company|add-listing|my-company|sign-in|login|admin|invite)(\/|$)/;

export default function FreeListingTab() {
  const path = usePathname() ?? "/";
  const { user, admin } = useSessionInfo();
  const [added, setAdded] = useState<boolean | null>(null);
  const signedIn = Boolean(user);

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    fetch("/api/company-info")
      .then((r) => r.json())
      .then((d) => !cancelled && setAdded(Boolean(d.company)))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [signedIn, path]);

  if (NOT_ON.test(path) || admin || user === undefined || (user && added !== false)) return null;
  return (
    <Link
      href="/free-listing"
      className="fixed right-0 top-1/2 z-30 -translate-y-1/2 rounded-l-lg border border-r-0 border-white bg-brand-accent px-1.5 py-3 text-xs font-semibold text-white shadow-lg [writing-mode:vertical-rl] hover:bg-brand-accent-light sm:px-2 sm:py-4 sm:text-sm"
    >
      <span className="inline-block rotate-180">Free Listing</span>
    </Link>
  );
}
