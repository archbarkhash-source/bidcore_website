"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, Mail, MessageCircle, Share2 } from "lucide-react";
import { inviteText, shareLinks } from "@/lib/invite-core";
import { withSrc } from "@/lib/acquisition-core";

// "Invite your network to Tender Connect": WhatsApp, LinkedIn, e-mail sent from here, or the plain link. Signed-in members get a personal link (so the invitation is counted
// when someone joins through it); a visitor who is not signed in can still share the general link.
interface Info {
  signedIn: boolean;
  link: string;
  name?: string;
  company?: string;
  sentToday?: number;
  perDay?: number;
  joined?: number;
}

const field = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/10";
const tile = "flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50";

export default function InviteToTenderConnect() {
  const [info, setInfo] = useState<Info | null>(null);
  const [note, setNote] = useState("");
  const [emails, setEmails] = useState("");
  const [copied, setCopied] = useState<"link" | "message" | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string; skipped?: { text: string; why: string }[] } | null>(null);
  const [canShare, setCanShare] = useState(false);

  const load = () =>
    fetch("/api/network-invite", { cache: "no-store" })
      .then((r) => r.json() as Promise<Info>)
      .then(setInfo)
      .catch(() => setInfo({ signedIn: false, link: `${window.location.origin}/sign-in?product=tender-connect` }));
  useEffect(() => {
    void load().then(() => setCanShare(typeof navigator.share === "function"));
  }, []);

  if (!info) return <p className="text-sm text-slate-500">Loading...</p>;

  // each way of sharing carries its own tag, so the admin can see which brought people in
  const who = { name: info.name ?? "A Bidcore member", company: info.company ?? "", note: note.trim() };
  const tag = (src: "whatsapp" | "linkedin" | "email" | "link") => withSrc(info.link, src, "member");
  const text = inviteText({ ...who, link: tag("link") }); // shown, and copied for a LinkedIn message
  const links = {
    whatsapp: shareLinks(inviteText({ ...who, link: tag("whatsapp") }), tag("whatsapp")).whatsapp,
    linkedin: shareLinks(text, tag("linkedin")).linkedin,
    email: shareLinks(inviteText({ ...who, link: tag("email") }), tag("email")).email,
  };

  async function copy(what: "link" | "message") {
    try {
      await navigator.clipboard.writeText(what === "link" ? tag("link") : text);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      /* the browser refused: the text is on screen to select */
    }
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const r = await fetch("/api/network-invite", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ emails, note }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string; sent?: string[]; skipped?: { text: string; why: string }[] };
      if (!r.ok) {
        setResult({ ok: false, text: j.error ?? "The invitations could not be sent.", skipped: j.skipped });
        return;
      }
      const n = j.sent?.length ?? 0;
      setResult({ ok: n > 0, text: n > 0 ? `Sent to ${n} ${n === 1 ? "address" : "addresses"}.` : "Nothing was sent.", skipped: j.skipped });
      if (n > 0) setEmails("");
      void load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <section aria-labelledby="share-h">
        <h2 id="share-h" className="text-lg font-semibold text-brand-navy">Share with your contacts</h2>
        <p className="mt-1 text-sm text-slate-600">
          {info.signedIn ? "This is your own link. When someone creates a profile through it, you are told how many joined." : (
            <>
              This is the general link.{" "}
              <Link href="/sign-in" className="font-medium text-brand-accent hover:underline">Sign in</Link> to get your own link and to send invitations by e-mail from here.
            </>
          )}
        </p>
        <label className="mt-4 block text-sm font-medium text-slate-700">
          Your note (optional)
          <textarea rows={2} maxLength={400} value={note} onChange={(e) => setNote(e.target.value)} className={field} placeholder="For example: We use it to invite contractors to our tenders." />
        </label>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <a href={links.whatsapp} target="_blank" rel="noopener noreferrer" className={tile}>
            <MessageCircle className="h-4 w-4 text-emerald-600" aria-hidden /> WhatsApp
          </a>
          <button type="button" onClick={() => { void copy("message"); window.open(links.linkedin, "_blank", "noopener,noreferrer"); }} className={tile}>
            <span aria-hidden className="inline-flex h-4 w-4 items-center justify-center rounded-[3px] bg-sky-700 text-[9px] font-bold leading-none text-white">in</span> LinkedIn
          </button>
          <a href={links.email} className={tile}>
            <Mail className="h-4 w-4 text-slate-600" aria-hidden /> My e-mail app
          </a>
          {canShare ? (
            <button type="button" className={tile} onClick={() => void navigator.share({ title: "Bidcore Tender Connect", text, url: tag("link") }).catch(() => undefined)}>
              <Share2 className="h-4 w-4 text-slate-600" aria-hidden /> More apps
            </button>
          ) : (
            <button type="button" className={tile} onClick={() => void copy("link")}>
              {copied === "link" ? <Check className="h-4 w-4 text-emerald-600" aria-hidden /> : <Copy className="h-4 w-4 text-slate-600" aria-hidden />} {copied === "link" ? "Link copied" : "Copy link"}
            </button>
          )}
        </div>
        <p className="mt-2 text-xs text-slate-500">LinkedIn only takes a link, so the message is copied for you to paste into a LinkedIn message{copied === "message" ? " (copied)" : ""}.</p>
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="whitespace-pre-line text-sm text-slate-700">{text}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50" onClick={() => void copy("message")}>
              {copied === "message" ? "Message copied" : "Copy message"}
            </button>
            {canShare && (
              <button type="button" className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50" onClick={() => void copy("link")}>
                {copied === "link" ? "Link copied" : "Copy link"}
              </button>
            )}
          </div>
        </div>
        {info.signedIn && <p className="mt-3 text-sm text-slate-600">People who created a profile through your link: <strong>{info.joined ?? 0}</strong></p>}
      </section>

      <section aria-labelledby="mail-h">
        <h2 id="mail-h" className="text-lg font-semibold text-brand-navy">Send invitations by e-mail from Bidcore</h2>
        {info.signedIn ? (
          <form onSubmit={send} className="mt-2 space-y-3">
            <label className="block text-sm font-medium text-slate-700">
              Their e-mail addresses (up to 10, separated by commas or lines)
              <textarea required rows={3} value={emails} onChange={(e) => setEmails(e.target.value)} className={field} placeholder="contact@theircompany.com, accounts@another.in" />
            </label>
            <p className="text-xs text-slate-500">
              Each person gets a separate e-mail from Bidcore with your name; their reply comes to you. Use company addresses: a personal mailbox (Gmail, Outlook, Yahoo...) cannot sign up. Everyone can choose to get no more invitations.
              You have sent {info.sentToday ?? 0} of {info.perDay ?? 20} today.
            </p>
            <button type="submit" disabled={busy || !emails.trim()} className="rounded-full bg-brand-accent px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-accent-light disabled:opacity-50">
              {busy ? "Sending..." : "Send invitations"}
            </button>
            {result && (
              <div role="status" className={`text-sm ${result.ok ? "text-emerald-700" : "text-red-700"}`}>
                <p>{result.text}</p>
                {result.skipped && result.skipped.length > 0 && (
                  <ul className="mt-1 list-disc pl-5 text-slate-600">
                    {result.skipped.map((s, i) => (
                      <li key={i}>{s.text}: {s.why}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </form>
        ) : (
          <p className="mt-2 text-sm text-slate-600">
            <Link href="/sign-in?next=/invite" className="font-medium text-brand-accent hover:underline">Sign in</Link> to send invitations by e-mail from your Bidcore account.
          </p>
        )}
      </section>
    </div>
  );
}
