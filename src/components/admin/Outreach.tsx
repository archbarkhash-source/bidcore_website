"use client";

import { useState } from "react";
import { Check, Copy, Mail, MessageCircle } from "lucide-react";
import { SHARE_GROUPS, SHARE_TARGETS, adminShare, shareMessage, sharePost, shareSignOff, SHARE_COMMENT } from "@/lib/acquisition-core";

// The admin's outreach screen: the messages (WhatsApp, LinkedIn, e-mail) and links to share the free listing. Each channel gets a link of its own, so the Acquisition screen shows
// which one brought the sign-ups. Nothing is sent from here and nothing is stored: the admin copies or opens each message.
const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
const tile = "flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50";

export default function Outreach({ site }: { site: string }) {
  const [target, setTarget] = useState<string>(SHARE_TARGETS[0].value);
  const [phone, setPhone] = useState("");
  const [mailTo, setMailTo] = useState("");
  // The messages the admin has edited by hand. They are kept until the page changes, and then written again for the new page.
  const [edits, setEdits] = useState<{ sig: string; v: Partial<Record<"whatsapp" | "linkedin" | "email" | "subject" | "post" | "comment", string>> }>({ sig: "", v: {} });
  const [copied, setCopied] = useState("");

  const who = {}; // the messages are the same for everyone: a plain "Hi," and an outreach note, with no name or company
  const sig = target;
  const written = {
    whatsapp: shareMessage("whatsapp", target, who).body,
    linkedin: shareMessage("linkedin", target, who).body,
    email: shareMessage("email", target, who).body,
    subject: shareMessage("email", target, who).subject,
    post: sharePost(target),
    comment: SHARE_COMMENT,
  };
  const mine = edits.sig === sig ? edits.v : {};
  const text = { ...written, ...mine };
  const edit = (k: keyof typeof written, v: string) => setEdits({ sig, v: { ...mine, [k]: v } });
  // The categories of outreach, as a drop-down with the chevron: each group holds the kinds of reader and the page the link opens. Used by the link selector and by the LinkedIn card.
  const targetOptions = SHARE_GROUPS.map((g) => (
    <optgroup key={g.group} label={g.group}>
      {g.targets.map((t) => (
        <option key={t.value} value={t.value}>
          {t.label}
        </option>
      ))}
    </optgroup>
  ));
  const share = adminShare(site, target, text, { phone, email: mailTo, subject: text.subject, signOff: shareSignOff(who), post: text.post, comment: text.comment });
  async function copy(what: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      /* the text is on screen to select */
    }
  }
  return (
    <div className="mt-4 space-y-8">
      <section aria-labelledby="share-h" className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 id="share-h" className="text-base font-semibold text-slate-900">Share the free listing</h2>
        <p className="mt-1 text-sm text-slate-600">
          One outreach message for each channel, the same for everyone (it starts with a plain &quot;Hi,&quot;). Edit it before you send. A WhatsApp number or an e-mail address is optional and only addresses the message. Each channel gets a link of its own, so the dashboard shows which one brought the sign-ups.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-xs font-medium text-slate-600">
            Where the link opens
            <select className={input} value={target} onChange={(e) => setTarget(e.target.value)}>
              {targetOptions}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600">
            WhatsApp number (optional)
            <input className={input} value={phone} inputMode="tel" maxLength={20} placeholder="98765 43210" onChange={(e) => setPhone(e.target.value)} />
          </label>
          <label className="text-xs font-medium text-slate-600">
            E-mail address (optional)
            <input className={input} type="email" value={mailTo} maxLength={120} placeholder="name@company.com" onChange={(e) => setMailTo(e.target.value)} />
          </label>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <div className="flex flex-col rounded-lg border border-slate-200 p-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <MessageCircle className="h-4 w-4 text-emerald-600" aria-hidden /> WhatsApp
            </p>
            <textarea aria-label="WhatsApp message" rows={9} maxLength={1200} className={`${input} flex-1`} value={text.whatsapp} onChange={(e) => edit("whatsapp", e.target.value)} />
            <div className="mt-2 grid grid-cols-2 gap-2">
              <a href={share.whatsapp} target="_blank" rel="noopener noreferrer" className={tile}>
                Open WhatsApp
              </a>
              <button type="button" className={tile} onClick={() => copy("whatsapp", share.whatsappText)}>
                {copied === "whatsapp" ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">{share.whatsapp.includes("wa.me/?") ? "No number given: WhatsApp asks whom to send it to." : "Opens the chat with this number."}</p>
          </div>

          <div className="flex flex-col rounded-lg border border-slate-200 p-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <span aria-hidden className="inline-flex h-4 w-4 items-center justify-center rounded-[3px] bg-sky-700 text-[9px] font-bold leading-none text-white">in</span> LinkedIn message
            </p>
            <label className="mt-1 text-[11px] font-medium text-slate-500">
              Outreach category (also sets the WhatsApp and e-mail text)
              <select aria-label="LinkedIn outreach category" className={input} value={target} onChange={(e) => setTarget(e.target.value)}>
                {targetOptions}
              </select>
            </label>
            <textarea aria-label="LinkedIn message" rows={9} maxLength={1200} className={`${input} flex-1`} value={text.linkedin} onChange={(e) => edit("linkedin", e.target.value)} />
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                className={tile}
                onClick={() => {
                  void copy("linkedin", share.linkedinMessage);
                  window.open(share.linkedin, "_blank", "noopener,noreferrer");
                }}
              >
                Copy and open LinkedIn
              </button>
              <button type="button" className={tile} onClick={() => copy("linkedin", share.linkedinMessage)}>
                {copied === "linkedin" ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">LinkedIn cannot open a message with text in it. The message and its link are copied: open the person&apos;s chat and paste.</p>
            <div className="mt-3 border-t border-slate-200 pt-3">
              <p className="text-xs font-semibold text-slate-700">Or share it as a LinkedIn post</p>
              <textarea aria-label="LinkedIn post" rows={4} maxLength={600} className={input} value={text.post} onChange={(e) => edit("post", e.target.value)} />
              <button
                type="button"
                className={`${tile} mt-2 w-full`}
                onClick={() => {
                  void copy("post", share.postText);
                  window.open(share.linkedinPost, "_blank", "noopener,noreferrer");
                }}
              >
                {copied === "post" ? "Copied, paste it in the post" : "Copy and open LinkedIn post"}
              </button>
              <p className="mt-1 text-[11px] text-slate-500">Opens a new LinkedIn post with the link. The quick line is copied: paste it above the link.</p>
            </div>
          </div>

          <div className="flex flex-col rounded-lg border border-slate-200 p-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <Mail className="h-4 w-4 text-slate-600" aria-hidden /> E-mail
            </p>
            <label className="mt-1 text-[11px] font-medium text-slate-500">
              Subject
              <input className={input} value={text.subject} maxLength={150} onChange={(e) => edit("subject", e.target.value)} />
            </label>
            <textarea aria-label="E-mail message" rows={7} maxLength={1500} className={`${input} flex-1`} value={text.email} onChange={(e) => edit("email", e.target.value)} />
            <div className="mt-2 grid grid-cols-2 gap-2">
              <a href={share.email} className={tile}>
                Open e-mail
              </a>
              <button type="button" className={tile} onClick={() => copy("email", share.emailText)}>
                {copied === "email" ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">Opens your e-mail program with the subject and message filled in.</p>
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-slate-200 p-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
            <span aria-hidden className="inline-flex h-4 w-4 items-center justify-center rounded-[3px] bg-sky-700 text-[9px] font-bold leading-none text-white">in</span> One line to comment under someone else&apos;s post
          </p>
          <p className="mt-0.5 text-xs text-slate-500">One line for every kind of reader. Open the other person&apos;s post, paste this as a comment, and the link follows on the same line.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto]">
            <input aria-label="One-line comment" className={input.replace("mt-1 ", "")} value={text.comment} maxLength={300} onChange={(e) => edit("comment", e.target.value)} />
            <button type="button" className={`${tile} sm:px-5`} onClick={() => copy("comment", share.commentText)}>
              {copied === "comment" ? <Check className="h-4 w-4 text-emerald-600" aria-hidden /> : <Copy className="h-4 w-4 text-slate-600" aria-hidden />} {copied === "comment" ? "Copied, paste it as a comment" : "Copy comment with link"}
            </button>
          </div>
          <p className="mt-1 break-all text-xs text-slate-500">{share.commentText}</p>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" className={`${tile} sm:w-auto sm:px-5`} onClick={() => copy("link", share.link)}>
            {copied === "link" ? <Check className="h-4 w-4 text-emerald-600" aria-hidden /> : <Copy className="h-4 w-4 text-slate-600" aria-hidden />} {copied === "link" ? "Link copied" : "Copy direct link"}
          </button>
          <p className="break-all text-xs text-slate-500">{share.link}</p>
        </div>
      </section>
    </div>
  );
}
