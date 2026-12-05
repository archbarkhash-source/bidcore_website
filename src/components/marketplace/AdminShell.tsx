import Link from "next/link";

const NAV = [
  ["", "Overview"],
  ["companies", "Companies"],
  ["listings", "Listings"],
  ["claims", "Claims"],
  ["enquiries", "Held enquiries"],
  ["reports", "Reports"],
  ["categories", "Categories"],
  ["duplicates", "Duplicates"],
  ["import", "Import"],
  ["audit", "Audit log"],
] as const;

type SP = Record<string, string | string[] | undefined>;
const v = (sp: SP, k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined));

export default function AdminShell({ active, title, sp = {}, children }: { active: (typeof NAV)[number][0]; title: string; sp?: SP; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Marketplace admin</p>
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      <nav className="mt-4 flex flex-wrap gap-1 border-b border-slate-200" aria-label="Admin sections">
        {NAV.map(([key, label]) => (
          <Link key={key} href={`/admin/marketplace${key ? `/${key}` : ""}`} aria-current={key === active ? "page" : undefined} className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${key === active ? "border-brand-navy text-brand-navy" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
            {label}
          </Link>
        ))}
      </nav>
      <div className="mt-6">
        {v(sp, "error") && <p role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{v(sp, "error")}</p>}
        {v(sp, "done") && <p role="status" className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Done{/^\d+$/.test(v(sp, "done")!) && v(sp, "done") !== "1" ? ` (${v(sp, "done")})` : ""}.</p>}
        {children}
      </div>
    </div>
  );
}

export const th = "px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500";
export const td = "px-3 py-2 align-top text-sm text-slate-700";
export const smallBtn = "rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-slate-500";
export const dangerBtn = "rounded-md border border-red-300 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50";
export const goodBtn = "rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700";
