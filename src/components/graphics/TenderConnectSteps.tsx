import { BadgeCheck, Building2, Check, FileSpreadsheet, FileText, Mail, MapPin, MessageCircle, Paperclip, Search, Send } from "lucide-react";
import { Bar, Pill } from "@/components/graphics/TenderConnectGraphics";

// Drawings for the Tender Connect page's "problem" and "how to use" sections. Like the other product illustrations they show the structure of the screens, with neutral
// labels only: no real company names, prices or statistics.

export type StepKind = "find" | "package" | "invite" | "quote" | "compare" | "profile" | "inbox" | "review" | "submitted";

function Window({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div aria-hidden className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-md">
      <div className="flex items-center gap-1.5 border-b border-slate-100 bg-slate-50 px-3 py-2">
        <span className="h-2 w-2 rounded-full bg-slate-300" />
        <span className="h-2 w-2 rounded-full bg-slate-300" />
        <span className="h-2 w-2 rounded-full bg-slate-300" />
        <span className="ml-2 text-[11px] font-medium text-slate-500">{title}</span>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

/** One picture for each step of "How Tender Connect works". It uses the words a site team uses (BOQ, tenderers, L1) with the names made up (A, B, C), and no prices. */
export function StepGraphic({ kind }: { kind: StepKind }) {
  const who = (n: string) => (
    <span className="flex items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-500">{n}</span>
      <span className="text-sm font-medium text-slate-800">Electrical Subcontractor {n}</span>
    </span>
  );
  if (kind === "find")
    return (
      <Window title="Contractor Network">
        <div className="flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-700">
          <Search className="h-4 w-4 text-slate-400" /> Electrical · Pune
        </div>
        <div className="mt-3 space-y-2">
          {["A", "B", "C"].map((n, i) => (
            <div key={n} className="flex items-center justify-between gap-2 rounded-md border border-slate-200 px-3 py-2.5">
              {who(n)}
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${i < 2 ? "bg-orange-500 text-white" : "border border-orange-500 text-orange-600"}`}>{i < 2 ? "In my directory" : "Add"}</span>
            </div>
          ))}
        </div>
      </Window>
    );
  if (kind === "package")
    return (
      <Window title="Bid package: Electrical">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {["BOQ", "Drawings", "Specifications", "Bid form"].map((x) => (
            <span key={x} className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">
              {x}
            </span>
          ))}
        </div>
        <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-slate-400">BOQ</p>
        <ul className="mt-1 divide-y divide-slate-100 rounded-md border border-slate-200 text-sm text-slate-700">
          {[["1", "Cable, 4 core, 25 sq mm", "200 m"], ["2", "Modular switches", "40 nos"], ["3", "Ceiling fans", "12 nos"]].map(([n, what, qty]) => (
            <li key={n} className="flex items-center gap-3 px-3 py-2.5">
              <span className="w-4 text-xs text-slate-400">{n}</span>
              <span className="flex-1 font-medium">{what}</span>
              <span className="text-slate-500">{qty}</span>
            </li>
          ))}
        </ul>
      </Window>
    );
  if (kind === "invite")
    return (
      <Window title="Tenderers">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-800">Electrical package</span>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white">
            <Send className="h-3.5 w-3.5" /> Invite Tenderers
          </span>
        </div>
        <div className="mt-3 space-y-2">
          {[["A", "Viewed", "amber"], ["B", "Viewed", "amber"], ["C", "Invited", "blue"]].map(([n, st, tone]) => (
            <div key={n} className="flex items-center justify-between gap-2 rounded-md border border-slate-200 px-3 py-2.5">
              {who(n)}
              <Pill tone={tone as "amber" | "blue"}>{st}</Pill>
            </div>
          ))}
        </div>
        <p className="mt-3 flex items-center gap-2 text-xs text-slate-500">
          <Mail className="h-4 w-4 text-sky-600" /> Each tenderer gets the same package by email
        </p>
      </Window>
    );
  if (kind === "quote")
    return (
      <Window title="Quotation: opened in the browser">
        <p className="text-xs text-slate-500">Electrical Subcontractor A enters a rate against each BOQ item</p>
        <ul className="mt-2 divide-y divide-slate-100 rounded-md border border-slate-200 text-sm text-slate-700">
          {[["Cable, 4 core, 25 sq mm", "200 m"], ["Modular switches", "40 nos"], ["Ceiling fans", "12 nos"]].map(([what, qty]) => (
            <li key={what} className="flex items-center gap-3 px-3 py-2">
              <span className="flex-1">
                <span className="block font-medium">{what}</span>
                <span className="block text-xs text-slate-500">{qty}</span>
              </span>
              <span className="flex h-8 w-24 items-center rounded border border-slate-300 bg-slate-50 px-2 text-xs text-slate-400">Rate</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-center gap-3">
          <span className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Submit quotation</span>
          <span className="text-xs text-slate-500">No software to install</span>
        </div>
      </Window>
    );
  if (kind === "profile")
    return (
      <Window title="Your company on Bidcore">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
            <Building2 className="h-6 w-6" />
          </span>
          <span>
            <span className="block text-sm font-semibold text-slate-900">Your Company Name</span>
            <span className="flex items-center gap-1 text-xs text-slate-500">
              <MapPin className="h-3 w-3" /> Pune, Maharashtra
            </span>
          </span>
        </div>
        <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Trades</p>
        <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
          {["Electrical", "Plumbing", "HVAC"].map((x) => (
            <span key={x} className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
              {x}
            </span>
          ))}
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <BadgeCheck className="h-4 w-4" /> Contractors can find you by trade and city
        </p>
      </Window>
    );
  if (kind === "inbox")
    return (
      <Window title="Your email">
        <div className="rounded-md border border-slate-200 p-3">
          <p className="flex items-center gap-2 text-xs text-slate-500">
            <Mail className="h-4 w-4 text-sky-600" /> From: an EPC contractor, through Bidcore
          </p>
          <p className="mt-2 text-sm font-semibold text-slate-900">You are invited to quote: Electrical package</p>
          <p className="mt-1 text-xs text-slate-500">Open the link to see the scope, BOQ and documents.</p>
          <span className="mt-3 inline-block rounded-md bg-orange-500 px-4 py-2 text-xs font-semibold text-white">Open the package</span>
        </div>
      </Window>
    );
  if (kind === "review")
    return (
      <Window title="Package: Electrical">
        <ul className="space-y-2 text-sm text-slate-700">
          {[[FileSpreadsheet, "BOQ", "3 items"], [FileText, "Specifications", "document"], [Paperclip, "Drawings", "documents"]].map(([Icon, name, what]) => {
            const I = Icon as typeof FileText;
            return (
              <li key={name as string} className="flex items-center gap-3 rounded-md border border-slate-200 px-3 py-2.5">
                <I className="h-4 w-4 text-slate-400" />
                <span className="flex-1 font-medium">{name as string}</span>
                <span className="text-xs text-slate-500">{what as string}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-slate-500">Check the quantities and the due date before you price.</p>
      </Window>
    );
  if (kind === "submitted")
    return (
      <Window title="Quotation">
        <div className="flex flex-col items-center gap-2 py-3 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-white">
            <Check className="h-6 w-6" />
          </span>
          <p className="text-sm font-semibold text-slate-900">Quotation submitted</p>
          <p className="text-xs text-slate-500">The contractor sees it next to the other quotations, item by item.</p>
        </div>
      </Window>
    );
  return (
    <Window title="Bid comparison (comparative statement)">
      <div className="grid grid-cols-[1.2fr_1fr_1fr_1fr] gap-x-2 gap-y-2 text-xs">
        <span className="text-slate-400">BOQ item</span>
        {["A", "B", "C"].map((b) => (
          <span key={b} className="text-center font-semibold text-slate-600">
            Subcontractor {b}
          </span>
        ))}
        {[
          ["Cable", 1],
          ["Switches", 2],
          ["Fans", 0],
        ].map(([what, low]) => (
          <div key={what as string} className="contents">
            <span className="self-center font-medium text-slate-800">{what as string}</span>
            {[0, 1, 2].map((c) => (
              <span key={c} className={`flex h-9 items-center justify-center rounded text-xs font-semibold ${c === low ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300" : "bg-slate-50 text-slate-400"}`}>
                {c === low ? "L1 (lowest)" : "Higher"}
              </span>
            ))}
          </div>
        ))}
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
        <BadgeCheck className="h-4 w-4" /> L1 is the lowest rate for that item
      </p>
    </Window>
  );
}

/** "Before and after" picture for the problem section: replies in every format, against one comparison on the same BOQ. */
export function BeforeAfterGraphic() {
  return (
    <div aria-hidden className="grid gap-4 md:grid-cols-2">
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Without a system</p>
        <div className="mt-4 space-y-2.5">
          {[
            [Mail, "Email thread", "-rotate-1"],
            [MessageCircle, "Chat message with a photo", "rotate-1"],
            [FileText, "PDF, different layout", "-rotate-1"],
            [FileSpreadsheet, "Spreadsheet, different columns", "rotate-1"],
          ].map(([Icon, label, tilt]) => {
            const I = Icon as typeof Mail;
            return (
              <div key={label as string} className={`flex items-center gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600 ${tilt as string}`}>
                <I className="h-4 w-4 text-slate-400" />
                {label as string}
                <Bar w="22%" className="ml-auto" />
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-sm text-slate-500">Each reply arrives in its own format, and someone has to retype it to compare.</p>
      </div>
      <div className="rounded-xl border border-orange-200 bg-white p-5 shadow-md">
        <p className="text-xs font-bold uppercase tracking-wider text-orange-600">With Tender Connect</p>
        <div className="mt-4 grid grid-cols-[1.4fr_1fr_1fr_1fr] gap-x-2 gap-y-2 text-[11px]">
          <span />
          {["A", "B", "C"].map((b) => (
            <span key={b} className="text-center font-semibold text-slate-500">
              Bidder {b}
            </span>
          ))}
          {[1, 2, 0].map((low, r) => (
            <div key={r} className="contents">
              <Bar w={["58%", "44%", "64%"][r]} className="self-center" />
              {[0, 1, 2].map((c) => (
                <span key={c} className={`flex h-7 items-center justify-center rounded ${c === low ? "bg-emerald-50 ring-1 ring-emerald-300" : "bg-slate-50"}`}>
                  <span className={`h-2 rounded-full ${c === low ? "bg-emerald-500" : "bg-slate-300"}`} style={{ width: `${[70, 56, 62][(r + c) % 3]}%` }} />
                </span>
              ))}
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-slate-600">Every bidder prices the same BOQ lines, so the quotations line up item by item.</p>
      </div>
    </div>
  );
}
