import { Star } from "lucide-react";

// Five stars, filled up to the rating (a half star is shown as filled from 0.5 up). Read-only; the review form has its own pickers.
export default function Stars({ value, size = 16, label }: { value: number; size?: number; label?: string }) {
  const full = Math.round(value);
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={label ?? `${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} width={size} height={size} aria-hidden className={n <= full ? "fill-amber-400 text-amber-400" : "fill-slate-100 text-slate-300"} />
      ))}
    </span>
  );
}
