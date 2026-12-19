"use client";

import { useState } from "react";
import MailComposer, { type MailKind } from "@/components/admin/MailComposer";

// A company's profile completion % with the buttons that open the e-mail to the company: a request to complete its profile (what is missing, and a link) and, where asked for, what is
// still needed for the Verified badge. The admin edits the address and the text before sending, and can send again whenever it helps. Used on the admin company lists.
export interface ProfileTip {
  key: string;
  label: string;
  tip: string;
  gain: number;
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const btn = "rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";
const sentBtn = "rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800 hover:bg-emerald-100";

export default function AskToComplete({
  id,
  percent,
  tips,
  askedAt,
  onSent,
  verification = false,
}: {
  id: number;
  percent?: number;
  tips?: ProfileTip[];
  hasEmail?: boolean;
  askedAt?: string | null;
  onSent?: () => void;
  /** Also offer the e-mail about what the company still needs for the Verified badge. */
  verification?: boolean;
}) {
  const [sentAt, setSentAt] = useState<string | null>(null);
  const [showTips, setShowTips] = useState(false);
  const [open, setOpen] = useState<MailKind | null>(null);
  if (percent === undefined) return null;
  const last = sentAt ?? askedAt ?? null;
  const toggle = (k: MailKind) => setOpen((o) => (o === k ? null : k));

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
      <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Profile completion">
        <div className={`h-full ${percent >= 70 ? "bg-emerald-500" : percent >= 40 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${percent}%` }} />
      </div>
      <span className="font-semibold text-slate-900">{percent}% complete</span>
      {percent < 100 && (
        <button type="button" aria-expanded={open === "completion"} onClick={() => toggle("completion")} className={last ? sentBtn : btn} title="Opens the e-mail so you can change the address and the text before sending">
          {last ? `Resend (sent ${day(last)})` : "Request to complete profile"}
        </button>
      )}
      {verification && (
        <button type="button" aria-expanded={open === "verification"} onClick={() => toggle("verification")} className={btn} title="E-mails the company what it still needs for the Verified badge">
          E-mail about verification
        </button>
      )}
      {percent < 100 && tips && tips.length > 0 && (
        <button type="button" aria-expanded={showTips} onClick={() => setShowTips((v) => !v)} className={btn}>
          {showTips ? "Hide suggestions" : `How to improve (${tips.length})`}
        </button>
      )}
      {showTips && tips && (
        <ol className="mt-1 w-full list-decimal space-y-1 rounded-md bg-slate-50 p-3 pl-7 text-slate-700">
          {tips.map((t) => (
            <li key={t.key}>
              {t.tip} <span className="font-semibold text-emerald-700">+{t.gain}%</span>
            </li>
          ))}
        </ol>
      )}
      {open && (
        <MailComposer
          id={id}
          kind={open}
          onClose={() => setOpen(null)}
          onSent={() => {
            if (open === "completion") setSentAt(new Date().toISOString());
            onSent?.();
          }}
        />
      )}
    </div>
  );
}
