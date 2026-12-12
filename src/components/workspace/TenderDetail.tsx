"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import type { DirectoryHit, WebInvitation, WebTenderDetail } from "@/lib/tc-web";

const input = "rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-accent focus:outline-none";

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) : "-");
const money = (n: number | null, currency: string) => (n == null ? "-" : new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(n));

function state(i: WebInvitation): { text: string; tone: string } {
  if (i.bid) return { text: `Quoted (revision ${i.bid.revision})`, tone: "text-emerald-700" };
  if (i.answer === "not_bidding") return { text: "Not bidding", tone: "text-slate-500" };
  if (i.answer === "bidding") return { text: "Will bid", tone: "text-blue-700" };
  if (i.answer === "not_sure") return { text: "Not sure yet", tone: "text-amber-700" };
  if (i.status === "pending") return { text: "Sending the e-mail", tone: "text-amber-700" };
  if (i.status === "failed") return { text: "E-mail failed", tone: "text-red-700" };
  if (i.viewedAt) return { text: "Opened, no reply yet", tone: "text-slate-600" };
  return { text: "Invited, not opened", tone: "text-slate-600" };
}

const mb = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

const RESULT_TEXT: Record<string, string> = {
  sent: "invited",
  pending: "e-mail being sent",
  already: "already invited",
  no_email: "no e-mail address on Bidcore",
  bounced: "e-mail address does not work",
  unsubscribed: "asked not to be invited",
  limit: "daily invitation limit reached",
  failed: "could not be invited, try again",
  not_found: "not found",
};

export default function TenderDetail({ initial, mayWrite }: { initial: WebTenderDetail; mayWrite: boolean }) {
  const router = useRouter();
  const t = initial;
  const [q, setQ] = useState("");
  const [trade, setTrade] = useState(t.trade ?? "");
  const [hits, setHits] = useState<DirectoryHit[] | null>(null);
  const [picked, setPicked] = useState<Record<string, DirectoryHit>>({});
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const invitedIds = new Set(t.invitations.map((i) => i.companyId));
  const open = t.status === "open";

  async function search(e?: FormEvent) {
    e?.preventDefault();
    setError("");
    setBusy("search");
    try {
      const p = new URLSearchParams({ q, trade });
      const r = await fetch(`/api/workspace/directory?${p}`);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setError(j.error ?? "The search did not work. Please try again.");
      else setHits(j.companies);
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy("");
    }
  }

  async function post(body: object) {
    const r = await fetch(`/api/workspace/tenders/${t.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ?? "That did not work. Please try again.");
    return j;
  }

  async function invite() {
    const ids = Object.keys(picked);
    if (!ids.length) return;
    setError("");
    setMsg("");
    setBusy("invite");
    try {
      const j = (await post({ action: "invite", companyIds: ids })) as { results: { companyId: string; status: string; companyName?: string }[] };
      const sent = j.results.filter((x) => x.status === "sent" || x.status === "pending").length;
      const problems = j.results.filter((x) => x.status !== "sent" && x.status !== "pending").map((x) => `${x.companyName ?? picked[x.companyId]?.name ?? x.companyId}: ${RESULT_TEXT[x.status] ?? x.status}`);
      setMsg(`${sent} invited.${problems.length ? ` Not invited: ${problems.join("; ")}.` : ""}`);
      setPicked({});
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }

  async function close() {
    if (!confirm("Close this tender? Contractors can no longer send quotations.")) return;
    setError("");
    setBusy("close");
    try {
      await post({ action: "close" });
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }

  async function uploadFiles(list: FileList | null) {
    if (!list?.length) return;
    setError("");
    setMsg("");
    setBusy("upload");
    try {
      for (const file of Array.from(list)) {
        setProgress(`Uploading ${file.name}...`);
        const buf = await file.arrayBuffer();
        const sha256 = hex(await crypto.subtle.digest("SHA-256", buf));
        const begin = await fetch(`/api/workspace/tenders/${t.id}/files`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: file.name, mime: file.type || "application/octet-stream", size: file.size, sha256 }),
        });
        const b = await begin.json().catch(() => ({}));
        if (!begin.ok) throw new Error(`${file.name}: ${b.error ?? "could not be uploaded."}`);
        if (!b.existing) {
          for (let i = 0; i < b.chunks; i++) {
            setProgress(`Uploading ${file.name} (${i + 1} of ${b.chunks})...`);
            const put = await fetch(`/api/workspace/files/${b.fileId}/chunks/${i}`, { method: "PUT", body: buf.slice(i * b.chunkBytes, Math.min((i + 1) * b.chunkBytes, buf.byteLength)) });
            if (!put.ok) throw new Error(`${file.name}: ${((await put.json().catch(() => ({}))) as { error?: string }).error ?? "a piece did not arrive."}`);
          }
          const done = await fetch(`/api/workspace/files/${b.fileId}/complete`, { method: "POST" });
          if (!done.ok) throw new Error(`${file.name}: ${((await done.json().catch(() => ({}))) as { error?: string }).error ?? "did not arrive complete. Upload it again."}`);
        }
      }
      setMsg("Documents uploaded.");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setProgress("");
      setBusy("");
    }
  }

  async function removeFile(id: string, name: string) {
    if (!confirm(`Remove ${name} from this tender?`)) return;
    setError("");
    const r = await fetch(`/api/workspace/files/${id}`, { method: "DELETE" });
    if (!r.ok) setError(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "The file could not be removed.");
    else router.refresh();
  }

  const quoted = t.invitations.filter((i) => i.bid && i.bid.amount != null).sort((a, b) => (a.bid!.amount as number) - (b.bid!.amount as number));
  const lowest = quoted[0]?.bid?.amount ?? null;

  return (
    <div className="mt-2 space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">{t.title}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {[t.projectName, t.trade, t.location].filter(Boolean).join(" · ") || "No project details"} · Last date {when(t.dueAt)} ·{" "}
            <span className={open ? "font-medium text-emerald-700" : "font-medium text-slate-500"}>{open ? "Open" : t.status}</span>
          </p>
        </div>
        {open && mayWrite && (
          <button type="button" onClick={close} disabled={busy === "close"} className="rounded-full border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:border-slate-400 disabled:opacity-60">
            Close tender
          </button>
        )}
      </div>
      {t.description && <p className="whitespace-pre-line rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-700">{t.description}</p>}

      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {msg && <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{msg}</p>}

      <section>
        <h2 className="text-lg font-semibold text-slate-900">Tender documents</h2>
        <p className="mt-1 text-sm text-slate-600">BOQ, drawings and specifications. Invited contractors download them from their private link. PDF, Word, Excel, CSV, text, ZIP and images, up to 15 MB each (40 MB in all).</p>
        {t.files.length > 0 && (
          <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-sm">
            {t.files.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                <a href={`/api/workspace/files/${f.id}`} className="font-medium text-brand-accent hover:underline">{f.name}</a>
                <span className="text-slate-500">
                  {mb(f.size)}
                  {open && mayWrite && (
                    <button type="button" onClick={() => removeFile(f.id, f.name)} className="ml-3 text-red-600 hover:underline">Remove</button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        {open && mayWrite && (
          <div className="mt-3">
            <label className={`inline-block rounded-full border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 ${busy === "upload" ? "opacity-60" : "cursor-pointer hover:border-slate-400"}`}>
              {busy === "upload" ? "Uploading..." : "Add documents"}
              <input type="file" multiple disabled={busy === "upload"} className="sr-only" onChange={(e) => { void uploadFiles(e.target.files); e.target.value = ""; }} />
            </label>
            {progress && <span className="ml-3 text-sm text-slate-600">{progress}</span>}
          </div>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Quotations</h2>
          <button type="button" onClick={() => router.refresh()} className="text-sm font-medium text-brand-accent hover:underline">Refresh</button>
        </div>
        {quoted.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No quotation yet. Invited contractors answer and quote online; they appear here as soon as they submit.</p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2">Rank</th>
                  <th className="px-3 py-2">Contractor</th>
                  <th className="px-3 py-2 text-right">Total price</th>
                  <th className="px-3 py-2">Against lowest</th>
                  <th className="px-3 py-2">Lead time</th>
                  <th className="px-3 py-2">Submitted</th>
                  <th className="px-3 py-2">Files</th>
                </tr>
              </thead>
              <tbody>
                {quoted.map((i, n) => {
                  const a = i.bid!.amount as number;
                  return (
                    <tr key={i.id} className={`border-t border-slate-100 ${n === 0 ? "bg-emerald-50/60" : ""}`}>
                      <td className="px-3 py-2 font-semibold">L{n + 1}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">{i.companyName}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{money(a, t.currency)}</td>
                      <td className="px-3 py-2">{n === 0 || !lowest ? "Lowest" : `+${(((a - lowest) / lowest) * 100).toFixed(1)}%`}</td>
                      <td className="px-3 py-2">{i.bid!.leadTimeWeeks != null ? `${i.bid!.leadTimeWeeks} weeks` : "-"}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{when(i.bid!.submittedAt)}</td>
                      <td className="px-3 py-2">
                        {i.bid!.files.length === 0 ? "-" : i.bid!.files.map((f) => (
                          <a key={f.id} href={`/api/workspace/files/${f.id}`} className="block text-brand-accent hover:underline">{f.name}</a>
                        ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold text-slate-900">Invited contractors ({t.invitations.length})</h2>
        {t.invitations.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No one is invited yet. Find contractors below.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-sm">
            {t.invitations.map((i) => {
              const s = state(i);
              return (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                  <span className="font-medium text-slate-900">{i.companyName}</span>
                  <span className={s.tone}>{s.text}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {open && mayWrite && (
        <section>
          <h2 className="text-lg font-semibold text-slate-900">Find contractors to invite</h2>
          <p className="mt-1 text-sm text-slate-600">Search the Bidcore directory. Each contractor gets an e-mail with a private link to answer and quote online, free of charge.</p>
          <form onSubmit={search} className="mt-3 flex flex-wrap gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Company name or city" className={`${input} min-w-[12rem] flex-1`} />
            <input value={trade} onChange={(e) => setTrade(e.target.value)} placeholder="Trade, e.g. Waterproofing" className={`${input} min-w-[12rem] flex-1`} />
            <button type="submit" disabled={busy === "search"} className="rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60">
              {busy === "search" ? "Searching..." : "Search"}
            </button>
          </form>

          {hits && (
            <div className="mt-3 rounded-lg border border-slate-200 bg-white">
              {hits.length === 0 ? (
                <p className="p-4 text-sm text-slate-600">No company matches. Try fewer words or a different trade.</p>
              ) : (
                <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto text-sm">
                  {hits.map((h) => {
                    const already = invitedIds.has(h.id);
                    const disabled = already || !h.reachable;
                    return (
                      <li key={h.id}>
                        <label className={`flex items-start gap-3 px-4 py-2.5 ${disabled ? "opacity-60" : "cursor-pointer hover:bg-slate-50"}`}>
                          <input
                            type="checkbox"
                            disabled={disabled}
                            checked={!!picked[h.id]}
                            onChange={(e) =>
                              setPicked((p) => {
                                const n = { ...p };
                                if (e.target.checked) n[h.id] = h;
                                else delete n[h.id];
                                return n;
                              })
                            }
                            className="mt-1"
                          />
                          <span>
                            <span className="font-medium text-slate-900">{h.name}</span>
                            <span className="block text-xs text-slate-500">
                              {[h.type, [h.city, h.state].filter(Boolean).join(", "), h.trades.join(", ")].filter(Boolean).join(" · ")}
                              {already ? " · already invited" : !h.reachable ? " · no e-mail address on Bidcore" : ""}
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
              {Object.keys(picked).length > 0 && (
                <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3">
                  <span className="text-sm text-slate-700">{Object.keys(picked).length} selected</span>
                  <button type="button" onClick={invite} disabled={busy === "invite"} className="rounded-full bg-brand-accent px-5 py-2 text-sm font-semibold text-white hover:bg-brand-accent-light disabled:opacity-60">
                    {busy === "invite" ? "Sending..." : `Invite ${Object.keys(picked).length} to quote`}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
