"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Star } from "lucide-react";
import Stars from "@/components/Stars";
import { MAX_COMMENT, type PublicReview, type ReviewSummary } from "@/lib/reviews-core";

// The Reviews part of a company page. A signed-in member gives 1 to 5 stars and may add a comment; one review each, which they can change or remove. Talks only to /api/reviews.
interface Data {
  summary: ReviewSummary;
  reviews: PublicReview[];
  mine: PublicReview | null;
  mineHidden: boolean;
  canReview: boolean;
  why: string | null;
  admin?: boolean; // the website admin is signed in (not a member)
}

const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default function CompanyReviews({ slug, company }: { slug: string; company: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [stars, setStars] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(
    () =>
      fetch(`/api/reviews?slug=${encodeURIComponent(slug)}`, { cache: "no-store" })
        .then((r) => {
          if (!r.ok) throw new Error("not ok");
          return r.json() as Promise<Data>;
        })
        .then((d) => {
          setData(d);
          setFailed(false);
        })
        .catch(() => setFailed(true)),
    [slug],
  );
  useEffect(() => {
    void load();
  }, [load]);

  function startEdit() {
    setStars(data?.mine?.stars ?? 0);
    setComment(data?.mine?.comment ?? "");
    setMsg(null);
    setEditing(true);
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    if (stars < 1) return setMsg({ ok: false, text: "Choose from 1 to 5 stars." });
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, stars, comment }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) return setMsg({ ok: false, text: j.error ?? "Your review could not be saved." });
      setEditing(false);
      setMsg({ ok: true, text: "Thank you. Your review is published." });
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Remove your review?")) return;
    setBusy(true);
    try {
      const r = await fetch("/api/reviews", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug }) });
      if (r.ok) {
        setMsg({ ok: true, text: "Your review was removed." });
        setStars(0);
        setComment("");
        await load();
      } else setMsg({ ok: false, text: "Your review could not be removed." });
    } finally {
      setBusy(false);
    }
  }

  if (failed) return <p className="mt-2 text-sm text-slate-500">Reviews could not be loaded right now.</p>;
  if (!data) return <p className="mt-2 text-sm text-slate-500">Loading reviews…</p>;

  const { summary } = data;
  const next = encodeURIComponent(`/contractor/${slug}#reviews`);
  const shownStars = hover || stars;
  const form = (
    <form onSubmit={send} className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-4">
      <p className="text-sm font-medium text-slate-900">{data.mine ? "Change your review" : `Review ${company}`}</p>
      <div className="mt-2 flex items-center gap-1" role="radiogroup" aria-label="Your rating" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={stars === n}
            aria-label={`${n} ${n === 1 ? "star" : "stars"}, ${WORDS[n]}`}
            onMouseEnter={() => setHover(n)}
            onClick={() => setStars(n)}
            className="rounded p-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700"
          >
            <Star width={30} height={30} aria-hidden className={n <= shownStars ? "fill-amber-400 text-amber-400" : "fill-white text-slate-300"} />
          </button>
        ))}
        <span className="ml-2 text-sm text-slate-600">{shownStars ? WORDS[shownStars] : "Tap a star"}</span>
      </div>
      <label className="mt-3 block text-sm font-medium text-slate-700">
        Comment (optional)
        <textarea
          rows={4}
          maxLength={MAX_COMMENT}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="What was it like to work with this company? Quality, timelines, communication, price."
          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700"
        />
        <span className="mt-0.5 block text-right text-xs text-slate-400">
          {comment.length}/{MAX_COMMENT}
        </span>
      </label>
      <p className="text-xs text-slate-500">Your review shows your first name and the initial of your last name, and your company. Please be fair and factual. Bidcore may remove reviews that are abusive or not genuine.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy} className="rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50">
          {busy ? "Saving…" : data.mine ? "Save changes" : "Post review"}
        </button>
        {editing && data.mine && (
          <button type="button" className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700" onClick={() => setEditing(false)}>
            Cancel
          </button>
        )}
        {msg && !msg.ok && (
          <span role="alert" className="text-sm text-red-700">
            {msg.text}
          </span>
        )}
      </div>
    </form>
  );

  return (
    <div className="mt-3">
      {summary.count > 0 ? (
        <div className="flex flex-wrap items-center gap-6">
          <div className="text-center">
            <p className="text-4xl font-semibold text-slate-900">{summary.average.toFixed(1)}</p>
            <Stars value={summary.average} size={18} />
            <p className="mt-1 text-xs text-slate-500">
              {summary.count} {summary.count === 1 ? "review" : "reviews"}
            </p>
          </div>
          <ul className="min-w-[12rem] flex-1 space-y-1 text-xs text-slate-600" aria-label="Reviews by stars">
            {[5, 4, 3, 2, 1].map((n) => (
              <li key={n} className="flex items-center gap-2">
                <span className="w-10 shrink-0">{n} star{n === 1 ? "" : "s"}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <span className="block h-full bg-amber-400" style={{ width: `${(summary.counts[n - 1] / summary.count) * 100}%` }} />
                </span>
                <span className="w-6 text-right tabular-nums">{summary.counts[n - 1]}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-slate-500">No reviews yet. Be the first to review {company}.</p>
      )}

      {msg?.ok && (
        <p role="status" className="mt-3 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {msg.text}
        </p>
      )}

      {data.mine && !editing && (
        <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-900">Your review</span>
            <Stars value={data.mine.stars} />
            {data.mineHidden && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800">Hidden by Bidcore</span>}
          </div>
          {data.mine.comment && <p className="mt-1 whitespace-pre-line text-slate-700">{data.mine.comment}</p>}
          <div className="mt-2 flex gap-3 text-xs">
            <button type="button" className="font-medium text-brand-accent hover:underline" onClick={startEdit}>
              Change
            </button>
            <button type="button" className="font-medium text-red-700 hover:underline" disabled={busy} onClick={remove}>
              Remove
            </button>
          </div>
        </div>
      )}

      {data.canReview ? (
        (!data.mine || editing) && form
      ) : (
        <p className="mt-4 rounded-md bg-slate-50 px-3 py-3 text-sm text-slate-700">
          {data.why}{" "}
          {data.admin && (
            <Link href="/admin/reviews" className="font-medium text-brand-accent hover:underline">
              Moderate reviews
            </Link>
          )}
          {data.why?.startsWith("Sign in") && (
            <Link href={`/sign-in?intent=contacts&next=${next}`} className="font-medium text-brand-accent hover:underline">
              Sign in or join free
            </Link>
          )}
        </p>
      )}

      {data.reviews.length > 0 && (
        <ul className="mt-5 divide-y divide-slate-100">
          {data.reviews.map((r) => (
            <li key={r.id} className="py-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <Stars value={r.stars} />
                <span className="font-medium text-slate-900">{r.name}</span>
                {r.company && <span className="text-slate-500">{r.company}</span>}
                <span className="text-xs text-slate-400">
                  {day(r.at)}
                  {r.edited ? " (edited)" : ""}
                </span>
              </div>
              {r.comment && <p className="mt-1 whitespace-pre-line text-slate-700">{r.comment}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
