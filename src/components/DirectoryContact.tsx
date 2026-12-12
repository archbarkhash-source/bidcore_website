"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Mail, MapPin, Phone, User } from "lucide-react";
import { useSessionInfo } from "@/lib/use-session";

export interface MaskedContact {
  phone: string | null;
  email: string | null;
  address: string | null;
  person?: boolean;
}

interface RealContact extends MaskedContact {
  website: string | null;
  contactName?: string | null;
  designation?: string | null;
}

// Contact block of a Bidcore directory company. Visitors see the masked copy from the public API (blurred); a signed-in member sees the real values, which
// are fetched separately and never part of the cached page.
export default function DirectoryContact({ slug, masked }: { slug: string; masked: MaskedContact }) {
  const { user: session, admin } = useSessionInfo();
  const signedIn = Boolean(session) || admin; // the signed-in website admin sees the contact like a signed-in member
  const [opened, setOpened] = useState<RealContact | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // A signed-in member gets the contact straight away. The server records the opening and applies the daily limit.
  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    const unavailable = "Contact details are not available right now.";
    fetch(`/api/contractors/contact?slug=${encodeURIComponent(slug)}`)
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.ok) setOpened(body.contact);
        else setError(body.error ?? unavailable);
      })
      .catch(() => !cancelled && setError(unavailable));
    return () => {
      cancelled = true;
    };
  }, [signedIn, slug, attempt]);

  const real = signedIn ? opened : null;
  const shown = real ?? masked;
  const blurred = real ? "" : "select-none blur-[5px]";
  const next = `/contractor/${slug}`;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">Contact</h2>
      <ul className="mt-3 space-y-2 text-sm text-slate-700">
        {(real ? real.contactName : masked.person) && (
          <li className="flex items-center gap-2">
            <User className="h-4 w-4 shrink-0 text-slate-400" />
            {real ? <span>{[real.contactName, real.designation].filter(Boolean).join(", ")}</span> : <span className="text-slate-500">Contact person: sign in to view</span>}
          </li>
        )}
        {shown.phone && (
          <li className="flex items-center gap-2">
            <Phone className="h-4 w-4 shrink-0 text-slate-400" />
            {real ? <a href={`tel:${shown.phone.replace(/\s/g, "")}`} className="hover:text-brand-accent">{shown.phone}</a> : <span aria-hidden className={blurred}>{shown.phone}</span>}
          </li>
        )}
        {shown.email && (
          <li className="flex items-center gap-2">
            <Mail className="h-4 w-4 shrink-0 text-slate-400" />
            {real ? <a href={`mailto:${shown.email}`} className="break-all hover:text-brand-accent">{shown.email}</a> : <span aria-hidden className={blurred}>{shown.email}</span>}
          </li>
        )}
        {shown.address && (
          <li className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span aria-hidden={!real} className={blurred}>{shown.address}</span>
          </li>
        )}
      </ul>

      {!real && session === null && !admin && (
        <div className="mt-4 rounded-md bg-slate-50 p-3 text-sm text-slate-600">
          <Link href={`/sign-in?intent=contacts&next=${encodeURIComponent(next)}`} className="font-semibold text-brand-accent hover:underline">
            Sign up free to view contact
          </Link>{" "}
          — verify your email once and see contact details across the Bidcore directory. Already a member?{" "}
          <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-medium text-brand-accent hover:underline">
            Sign in
          </Link>
          .
        </div>
      )}
      {!real && signedIn && !error && <p className="mt-4 text-sm text-slate-500">Opening contact…</p>}
      {!real && signedIn && error && (
        <p className="mt-3 text-sm text-red-600">
          {error}{" "}
          <button
            type="button"
            onClick={() => {
              setError(null);
              setAttempt((n) => n + 1);
            }}
            className="font-medium underline"
          >
            Try again
          </button>
        </p>
      )}
      <p className="mt-4 text-xs text-slate-400">Company contact details as the company publishes them. Not your company? Tell us and we will remove or correct it.</p>
    </div>
  );
}
