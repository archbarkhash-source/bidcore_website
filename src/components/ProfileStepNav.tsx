import { Check } from "lucide-react";
import { PROFILE_STEPS, type ProfileStepKey } from "@/lib/profile-steps";

// The numbered steps of a company profile. With `onSelect` each is a button (My Company); without it they only show where the member is (Add company, step 1 of 8).
export default function ProfileStepNav({ current, onSelect }: { current: ProfileStepKey; onSelect?: (key: ProfileStepKey) => void }) {
  const at = PROFILE_STEPS.findIndex((s) => s.key === current);
  return (
    <nav aria-label="Company profile steps" className="overflow-x-auto">
      <ol className="flex min-w-max gap-1 border-b border-slate-200">
        {PROFILE_STEPS.map((s, i) => {
          const on = s.key === current;
          const before = i < at;
          const inner = (
            <>
              <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold ${on ? "bg-brand-navy text-white" : before ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-600"}`}>
                {before ? <Check className="h-3 w-3" aria-hidden /> : i + 1}
              </span>
              {s.label}
            </>
          );
          const cls = `-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm ${on ? "border-brand-navy font-semibold text-brand-navy" : "border-transparent text-slate-600"}`;
          return (
            <li key={s.key}>
              {onSelect ? (
                <button type="button" aria-current={on ? "step" : undefined} onClick={() => onSelect(s.key)} className={`${cls} ${on ? "" : "hover:text-brand-navy"}`}>
                  {inner}
                </button>
              ) : (
                <span aria-current={on ? "step" : undefined} className={cls}>
                  {inner}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
