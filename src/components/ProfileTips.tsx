"use client";

import { useEffect, useState } from "react";

// "How to improve your profile" for the signed-in member's own company: its completion % and the next things to add, the biggest gain first. Shows nothing until the member has a profile.
interface Tip {
  key: string;
  tip: string;
  gain: number;
}

export default function ProfileTips() {
  const [data, setData] = useState<{ percent: number | null; tips: Tip[] } | null>(null);
  useEffect(() => {
    fetch("/api/company-tips", { cache: "no-store" })
      .then((r) => r.json() as Promise<{ percent: number | null; tips: Tip[] }>)
      .then(setData)
      .catch(() => undefined);
  }, []);
  if (!data || data.percent === null) return null;
  return (
    <section aria-labelledby="tips-h" className="mb-8 rounded-lg border border-slate-200 bg-white p-5">
      <h2 id="tips-h" className="text-base font-semibold text-slate-900">Your profile is {data.percent}% complete</h2>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={data.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Profile completion">
        <div className={`h-full ${data.percent >= 70 ? "bg-emerald-500" : data.percent >= 40 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${data.percent}%` }} />
      </div>
      {data.tips.length === 0 ? (
        <p className="mt-3 text-sm text-emerald-700">Your profile is complete. Well done.</p>
      ) : (
        <>
          <p className="mt-3 text-sm font-medium text-slate-800">How to improve your profile</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-slate-700">
            {data.tips.map((t) => (
              <li key={t.key}>
                {t.tip} <span className="font-semibold text-emerald-700">+{t.gain}%</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
