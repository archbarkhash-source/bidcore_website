"use client";

import Link from "next/link";
import { FormEvent, useRef, useState } from "react";
import { X } from "lucide-react";
import { useSession } from "@/lib/use-session";

// "Enquire now" on a company page: opens a small form. A visitor is first asked to sign in; the enquiry is e-mailed to the company by /api/enquiries.
interface Props {
  slug: string;
  company: string;
  productId?: number;
  productName?: string;
  className: string;
}

const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";

export default function EnquireButton({ className, ...props }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        Enquire now
      </button>
      <dialog ref={dialog} onClose={() => setOpen(false)} aria-label={`Enquire with ${props.company}`} className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-xl border border-slate-200 bg-white p-0 text-left shadow-xl backdrop:bg-slate-900/50">
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Enquire with {props.company}</h2>
              {props.productName && <p className="text-sm text-slate-500">{props.productName}</p>}
            </div>
            <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="rounded p-1 text-slate-500 hover:bg-slate-100">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          {open && <EnquiryForm {...props} />}
        </div>
      </dialog>
    </>
  );
}

function EnquiryForm({ slug, productId }: Omit<Props, "className">) {
  const session = useSession();
  const [quantity, setQuantity] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const next = encodeURIComponent(`/contractor/${slug}`);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/enquiries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, product_id: productId, quantity, message }) });
      const body = await res.json().catch(() => ({}));
      if (res.ok) setSent(true);
      else setError(body.error ?? "The enquiry could not be sent.");
    } catch {
      setError("Couldn't reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (session === undefined) return <p className="mt-4 text-sm text-slate-500">Loading…</p>;
  if (!session)
    return (
      <div className="mt-4 text-sm text-slate-600">
        <p>Sign in to send an enquiry. It is free; we verify your email with a code.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href={`/sign-in?intent=contacts&next=${next}`} className="rounded-full bg-brand-accent px-5 py-2 font-semibold text-white hover:bg-brand-accent-light">
            Sign up free
          </Link>
          <Link href={`/login?next=${next}`} className="rounded-full border border-slate-300 px-5 py-2 font-semibold text-slate-700 hover:border-brand-navy">
            Sign in
          </Link>
        </div>
      </div>
    );
  if (sent)
    return (
      <p role="status" className="mt-4 rounded-md bg-emerald-50 px-3 py-3 text-sm text-emerald-900">
        Your enquiry was emailed to the company. Their reply will come to your email.
      </p>
    );
  return (
    <form onSubmit={submit} className="mt-4 space-y-3">
      <label className="block text-sm font-medium text-slate-700">
        Quantity or area <span className="font-normal text-slate-400">(optional)</span>
        <input className={input} value={quantity} onChange={(e) => setQuantity(e.target.value)} maxLength={60} placeholder="2,000 sq.ft" />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        What do you need? *
        <textarea className={input} rows={4} required minLength={10} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Site location, work or material needed, and when you need it. Ask for a quote." />
      </label>
      {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="w-full rounded-full bg-brand-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-accent-light disabled:opacity-60">
        {busy ? "Sending…" : "Send enquiry"}
      </button>
      <p className="text-xs text-slate-500">Your name, company, email and phone number are sent to this company with the enquiry.</p>
    </form>
  );
}
