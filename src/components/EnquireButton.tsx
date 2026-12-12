"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useSession } from "@/lib/use-session";

// A visitor can write the enquiry first; it is kept in this browser tab while they sign up (or sign in) and is there again when they come back to the company page.
const draftKey = (slug: string) => `bidcore-enquiry:${slug}`;
const readDraft = (slug: string): { quantity: string; message: string } | null => {
  try {
    return JSON.parse(sessionStorage.getItem(draftKey(slug)) ?? "null");
  } catch {
    return null;
  }
};
let reopened = false; // after signing up the page comes back with ?enquire=1; only the first button on the page opens

// "Enquire now" on a company page: opens a small form. A visitor is first asked to sign in; the enquiry is e-mailed to the company by /api/enquiries.
interface Props {
  slug: string;
  company: string;
  productId?: number;
  productName?: string;
  className: string;
  label?: string; // the button's words ("Enquire now" when left out)
  heading?: string; // the form's title ("Enquire with <company>" when left out)
  presetMessage?: string; // text already in the message box, for a request such as a prequalification request
  submitLabel?: string; // the send button's words ("Send enquiry" when left out)
}

const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";

export default function EnquireButton({ className, label = "Enquire now", ...props }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const session = useSession();
  useEffect(() => {
    if (reopened || !session || new URLSearchParams(location.search).get("enquire") !== "1" || !readDraft(props.slug)) return;
    reopened = true;
    history.replaceState(null, "", location.pathname);
    const timer = setTimeout(() => {
      setOpen(true);
      dialog.current?.showModal();
    }, 0);
    return () => clearTimeout(timer);
  }, [session, props.slug]);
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
        {label}
      </button>
      <dialog ref={dialog} onClose={() => setOpen(false)} aria-label={`Enquire with ${props.company}`} className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-xl border border-slate-200 bg-white p-0 text-left shadow-xl backdrop:bg-slate-900/50">
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{props.heading ?? `Enquire with ${props.company}`}</h2>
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

function EnquiryForm({ slug, productId, presetMessage, submitLabel = "Send enquiry" }: Omit<Props, "className">) {
  const session = useSession();
  const router = useRouter();
  const [draft] = useState(() => readDraft(slug));
  const [quantity, setQuantity] = useState(draft?.quantity ?? "");
  const [message, setMessage] = useState(draft?.message ?? presetMessage ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const next = encodeURIComponent(`/contractor/${slug}?enquire=1`);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/enquiries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, product_id: productId, quantity, message }) });
      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        sessionStorage.removeItem(draftKey(slug));
        setSent(true);
      }
      else setError(body.error ?? "The enquiry could not be sent.");
    } catch {
      setError("Couldn't reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const visitor = session === null;
  const keep = () => sessionStorage.setItem(draftKey(slug), JSON.stringify({ quantity, message }));
  function keepAndSignUp(e: FormEvent) {
    e.preventDefault();
    keep();
    router.push(`/sign-in?intent=contacts&next=${next}`);
  }

  if (session === undefined) return <p className="mt-4 text-sm text-slate-500">Loading…</p>;
  if (sent)
    return (
      <p role="status" className="mt-4 rounded-md bg-emerald-50 px-3 py-3 text-sm text-emerald-900">
        Your enquiry was emailed to the company at its registered email address. Their reply will come to your email.
      </p>
    );
  return (
    <form onSubmit={visitor ? keepAndSignUp : submit} className="mt-4 space-y-3">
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
        {visitor ? "Sign up to send" : busy ? "Sending…" : submitLabel}
      </button>
      {visitor ? (
        <p className="text-xs text-slate-500">
          We verify your email with a one-time code, and your message is kept here meanwhile. Already a member?{" "}
          <Link href={`/login?next=${next}`} onClick={keep} className="font-semibold text-brand-accent hover:underline">
            Sign in
          </Link>
        </p>
      ) : (
        <p className="text-xs text-slate-500">The message is emailed to the company&apos;s registered email address, with your name, company, email and phone number so it can reply.</p>
      )}
    </form>
  );
}
