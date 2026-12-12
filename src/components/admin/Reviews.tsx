"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Stars from "@/components/Stars";
import type { AdminReview, ReviewStatus } from "@/lib/reviews-core";

// The admin's review moderation list. Talks only to /api/admin/reviews.
interface List {
  reviews: AdminReview[];
  total: number;
  counts: Record<ReviewStatus, number>;
}

const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
const btn = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default function Reviews() {
  const [list, setList] = useState<List | null>(null);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const [stars, setStars] = useState("");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(
    (s: string, st: string, query: string) =>
      fetch(`/api/admin/reviews?status=${s}&stars=${st}&q=${encodeURIComponent(query)}`, { cache: "no-store" })
        .then((r) => {
          if (!r.ok) throw new Error("not ok");
          return r.json() as Promise<List>;
        })
        .then((j) => {
          setList(j);
          setFailed(false);
        })
        .catch(() => setFailed(true)),
    [],
  );
  useEffect(() => {
    const t = setTimeout(() => void load(status, stars, q), 300);
    return () => clearTimeout(t);
  }, [status, stars, q, load]);

  async function act(id: number, action: "hide" | "show" | "delete") {
    if (action === "delete" && !confirm("Delete this review for good?")) return;
    setBusy(id);
    setMsg(null);
    try {
      const r = await fetch("/api/admin/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, id }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) setMsg({ ok: false, text: j.error ?? "The change could not be saved." });
      else {
        setMsg({ ok: true, text: action === "hide" ? "Review hidden from the company page." : action === "show" ? "Review is showing again." : "Review deleted." });
        await load(status, stars, q);
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-4 space-y-4">
      {list && (
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { label: "All reviews", value: list.counts.published + list.counts.hidden },
            { label: "Showing", value: list.counts.published },
            { label: "Hidden", value: list.counts.hidden },
          ].map((s) => (
            <div key={s.label} className="rounded-lg border border-slate-200 bg-white p-3">
              <p className="text-xs text-slate-500">{s.label}</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">{s.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[14rem] flex-1 text-sm font-medium text-slate-700">
          Search company, member or comment
          <input className={input} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Show
          <select className={input} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            <option value="published">Showing</option>
            <option value="hidden">Hidden</option>
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Stars
          <select className={input} value={stars} onChange={(e) => setStars(e.target.value)}>
            <option value="">Any</option>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? "star" : "stars"}
              </option>
            ))}
          </select>
        </label>
      </div>

      {msg && (
        <p role="status" className={`text-sm font-medium ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
          {msg.text}
        </p>
      )}
      {failed && <p className="text-sm text-red-700">The reviews could not be loaded. Check that you are signed in and try again.</p>}
      {list && list.reviews.length === 0 && <p className="text-sm text-slate-500">No reviews match.</p>}

      <ul className="space-y-2">
        {list?.reviews.map((r) => (
          <li key={r.id} className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Stars value={r.stars} />
              {r.slug ? (
                <Link href={`/contractor/${r.slug}#reviews`} target="_blank" className="font-medium text-slate-900 underline-offset-2 hover:underline">
                  {r.company}
                </Link>
              ) : (
                <span className="font-medium text-slate-900">{r.company}</span>
              )}
              {r.status === "hidden" && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800">Hidden</span>}
              <span className="text-xs text-slate-500">{day(r.at)}</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              By {r.reviewer}
              {r.reviewerCompany ? `, ${r.reviewerCompany}` : ""}
              {r.reviewerEmail ? ` · ${r.reviewerEmail}` : ""}
            </p>
            {r.comment ? <p className="mt-2 whitespace-pre-line text-sm text-slate-800">{r.comment}</p> : <p className="mt-2 text-sm italic text-slate-400">Stars only, no comment.</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {r.status === "published" ? (
                <button type="button" className={btn} disabled={busy === r.id} onClick={() => act(r.id, "hide")}>
                  Hide
                </button>
              ) : (
                <button type="button" className={btn} disabled={busy === r.id} onClick={() => act(r.id, "show")}>
                  Show again
                </button>
              )}
              <button type="button" className={`${btn} border-red-200 text-red-700 hover:bg-red-50`} disabled={busy === r.id} onClick={() => act(r.id, "delete")}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
