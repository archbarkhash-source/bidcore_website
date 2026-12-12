import { BadgeCheck } from "lucide-react";

// The Verified badge: shown only on a company the website admin has checked (admin-companies.ts). A company that is not verified shows nothing at all.
export default function VerifiedBadge({ className = "" }: { className?: string }) {
  return (
    <span title="Checked by Bidcore" className={`inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 ${className}`}>
      <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
      Verified
    </span>
  );
}
