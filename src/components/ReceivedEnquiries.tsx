import type { ReceivedEnquiry } from "@/lib/enquiry";

// On My Company: the enquiries sent from the company's page (they are also e-mailed).
export default function ReceivedEnquiries({ enquiries, listed }: { enquiries: ReceivedEnquiry[]; listed: boolean }) {
  return (
    <section className="mt-4 rounded-lg border border-slate-200 bg-white p-6">
      <h2 className="text-sm font-semibold text-slate-900">Enquiries received</h2>
      {enquiries.length === 0 ? (
        <p className="mt-1 text-sm text-slate-500">{listed ? "None yet. They are emailed to you and listed here." : "Show your company on the website to receive enquiries."}</p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-100">
          {enquiries.map((q) => (
            <li key={q.id} className="py-3 text-sm">
              <p className="font-medium text-slate-900">
                {[q.name, q.company].filter(Boolean).join(", ") || "A member"}
                <span className="ml-2 text-xs font-normal text-slate-400">{new Date(q.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}</span>
              </p>
              {(q.product_name || q.quantity) && <p className="text-xs text-slate-500">{[q.product_name, q.quantity].filter(Boolean).join(" · ")}</p>}
              <p className="mt-1 whitespace-pre-wrap break-words text-slate-700">{q.message}</p>
              <p className="mt-1 break-all text-xs">
                {q.email && (
                  <a href={`mailto:${q.email}`} className="font-medium text-brand-accent hover:underline">
                    {q.email}
                  </a>
                )}
                {q.phone && <span className="ml-3 text-slate-600">{q.phone}</span>}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
