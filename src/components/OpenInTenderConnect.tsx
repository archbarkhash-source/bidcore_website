"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MonitorSmartphone } from "lucide-react";
import { signUpHref } from "@/lib/app-links";
import { tenderConnectUrl, type TenderConnectTarget } from "@/lib/tender-connect-link";

// "Open in Tender Connect": asks the operating system to open the Tender Connect desktop program on this company or tender (see lib/tender-connect-link.ts).
// A web page cannot tell whether a program is installed, so it watches for the browser losing focus: if the page is still in front after a moment, the program did not
// open, and the choices to sign up for Tender Connect (desktop or web) are shown instead.
export default function OpenInTenderConnect({ target, className, label = "Open in Tender Connect", full = false }: { target: TenderConnectTarget; className?: string; label?: string; full?: boolean }) {
  const [missed, setMissed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const left = useRef(false);

  useEffect(() => {
    const away = () => {
      left.current = true; // the browser handed over to another program
    };
    window.addEventListener("blur", away);
    document.addEventListener("visibilitychange", away);
    return () => {
      window.removeEventListener("blur", away);
      document.removeEventListener("visibilitychange", away);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function open() {
    setMissed(false);
    left.current = false;
    const a = document.createElement("a");
    a.href = tenderConnectUrl(target);
    a.click();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => !left.current && setMissed(true), 1800);
  }

  const company = target.kind === "company" ? target.slug : undefined;
  return (
    <div className={full ? "mt-2 w-full" : "inline-block"}>
      <button type="button" onClick={open} className={className ?? (full ? "flex w-full items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-slate-500" : "inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:border-brand-navy")}>
        <MonitorSmartphone className="h-4 w-4" aria-hidden />
        {label}
      </button>
      {missed && (
        <div role="status" className="mt-2 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-600 shadow-sm">
          <p className="font-medium text-slate-800">Tender Connect did not open.</p>
          <p className="mt-1">It opens only if the desktop program is installed on this computer.</p>
          <p className="mt-2">
            <Link href={signUpHref("tender-connect", { intent: "publish", ...(company ? { company } : {}) })} className="font-semibold text-brand-accent hover:underline">
              Sign up to Tender Connect
            </Link>{" "}
            · <Link href="/send-tender-invite" className="font-medium text-brand-accent hover:underline">How it works</Link>
          </p>
        </div>
      )}
    </div>
  );
}
