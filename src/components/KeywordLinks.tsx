import Link from "next/link";

// A box of keyword links on a company page ("Also listed in", "Related searches"): each searches the directory for that keyword in the company's city.
const FIRST = 10;

export default function KeywordLinks({ title, keywords, city }: { title: string; keywords: string[]; city: string | null }) {
  if (keywords.length === 0) return null;
  const chips = (list: string[]) => (
    <ul className="flex flex-wrap gap-2">
      {list.map((k) => (
        <li key={k}>
          <Link href={`/contractors?${new URLSearchParams(city ? { q: k, city } : { q: k })}`} className="block rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 shadow-sm hover:border-brand-accent hover:text-brand-accent">
            {k}
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <section className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="mb-3 text-sm font-semibold text-slate-900">{title}</h2>
      {chips(keywords.slice(0, FIRST))}
      {keywords.length > FIRST && (
        <details className="mt-2">
          <summary className="cursor-pointer text-sm font-medium text-brand-accent">More</summary>
          <div className="mt-2">{chips(keywords.slice(FIRST))}</div>
        </details>
      )}
    </section>
  );
}
