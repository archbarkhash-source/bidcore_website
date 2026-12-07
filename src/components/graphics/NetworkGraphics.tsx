// The homepage's drawings. Plain SVG and CSS only: no image files, no stock photos, nothing to download, sharp on every screen.
// They are illustrations of how the network works, so they carry no company names, counts or values.
import { Building2, ClipboardCheck, HardHat, Mail, MapPin, MessageSquare, PaintRoller, Truck, Wrench, Zap } from "lucide-react";
import type { ReactNode } from "react";
import { Bar, Float, Frame, Pill } from "@/components/graphics/TenderConnectGraphics";

/** Finding contractors around a project: the site in the middle, contractors of different trades nearby. A drawing, not a real map: no names, distances or counts. */
export function LocationMatchGraphic() {
  return (
    <Frame>
      <Float icon={ClipboardCheck} title="Questionnaire" sub="Screen bidders" filled className="-bottom-1 right-0" />
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xl">
        <svg viewBox="0 0 400 300" className="absolute inset-0 h-full w-full">
          <path d="M0 78L400 120M0 232L400 196M96 0L132 300M292 0L262 300" stroke="#e2e8f0" strokeWidth="10" fill="none" />
          <circle cx="200" cy="150" r="118" fill="#f97316" fillOpacity="0.06" stroke="#fb923c" strokeDasharray="5 7" strokeWidth="2" />
          <circle cx="200" cy="150" r="66" fill="#f97316" fillOpacity="0.08" />
          <path d="M200 150L88 72M200 150L316 78M200 150L84 226M200 150L314 222" stroke="#1b4a94" strokeOpacity="0.35" strokeWidth="2" />
        </svg>
        <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-orange-500 text-white shadow-lg ring-4 ring-white">
            <MapPin className="h-7 w-7" />
          </span>
          <span className="mt-1.5 whitespace-nowrap rounded bg-brand-navy px-2 py-0.5 text-[11px] font-semibold text-white">Your project</span>
        </div>
        <Trade className="left-[22%] top-[24%]" icon={<Building2 className="h-4 w-4" />} label="Civil" />
        <Trade className="left-[79%] top-[26%]" icon={<Zap className="h-4 w-4" />} label="Electrical" />
        <Trade className="left-[21%] top-[75%]" icon={<Wrench className="h-4 w-4" />} label="Mechanical" />
        <Trade className="left-[78%] top-[74%]" icon={<PaintRoller className="h-4 w-4" />} label="Finishing" />
      </div>
    </Frame>
  );
}

function Trade({ className, icon, label }: { className: string; icon: ReactNode; label: string }) {
  return (
    <div className={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center ${className}`}>
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1b4a94] text-white shadow ring-2 ring-white">{icon}</span>
      <span className="mt-1 rounded bg-white px-1.5 text-[10px] font-semibold text-slate-700 shadow-sm">{label}</span>
    </div>
  );
}

/** Contractor side of a Tender Connect invitation: the online page opened from the e-mail (documents, will you bid, rates, submit). Neutral bars only, no names or prices. */
export function InvitedBidGraphic() {
  return (
    <Frame>
      <Float icon={Mail} title="Email invitation" sub="Opens in the browser" filled className="-top-1 left-0" />
      <Float icon={MessageSquare} title="Message" sub="Ask a question" className="-bottom-1 right-0" />
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white text-slate-900 shadow-2xl">
        <div className="flex gap-1.5 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
        </div>
        <div className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Tender invitation</p>
          <Bar w="70%" className="mt-2 bg-slate-800" />
          <div className="mt-4 flex items-center justify-between rounded-md border border-slate-100 p-2.5">
            <span className="text-[11px] font-semibold text-slate-700">Will you bid?</span>
            <span className="flex gap-1.5">
              <Pill tone="green">Yes</Pill>
              <Pill tone="slate">No</Pill>
            </span>
          </div>
          <div className="mt-3 grid grid-cols-[2fr_1fr] items-center gap-x-4 gap-y-3 text-[10px] text-slate-400">
            <span>BOQ item</span>
            <span>Your rate</span>
            {[80, 64, 72].map((w) => (
              <div key={w} className="contents">
                <Bar w={`${w}%`} className="bg-slate-300" />
                <div className="h-6 rounded border border-slate-300 bg-slate-50" />
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-md bg-orange-500 py-2 text-center text-[11px] font-semibold text-white">Submit bid</div>
        </div>
      </div>
    </Frame>
  );
}

/** Hero: the four kinds of construction business, joined through Bidcore. */
export function NetworkHeroGraphic() {
  return (
    <div className="relative mx-auto aspect-[5/4] w-full max-w-xl" role="img" aria-label="EPC companies, general contractors, subcontractors and material suppliers connected through Bidcore">
      <svg viewBox="0 0 500 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
        {[190, 140, 90].map((r) => (
          <circle key={r} cx="250" cy="200" r={r} fill="none" stroke="#ffffff" strokeOpacity="0.07" />
        ))}
        <g stroke="#fb923c" strokeWidth="2" strokeDasharray="5 7" fill="none" strokeLinecap="round">
          <path d="M250 200 L92 78" />
          <path d="M250 200 L408 78" />
          <path d="M250 200 L92 322" />
          <path d="M250 200 L408 322" />
        </g>
        <g stroke="#ffffff" strokeOpacity="0.18" fill="none">
          <path d="M92 78 Q250 10 408 78" />
          <path d="M408 78 Q470 200 408 322" />
          <path d="M408 322 Q250 390 92 322" />
          <path d="M92 322 Q30 200 92 78" />
        </g>
        {[
          [171, 139],
          [329, 139],
          [171, 261],
          [329, 261],
          [250, 44],
          [439, 200],
          [250, 356],
          [61, 200],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="4.5" fill="#fb923c" />
        ))}
      </svg>

      <div className="absolute left-1/2 top-1/2 flex h-24 w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-2xl bg-orange-500 shadow-2xl shadow-orange-500/30 sm:h-28 sm:w-28">
        {/* eslint-disable-next-line @next/next/no-img-element -- the same logo mark as the header */}
        <img src="/images/favicon.png" alt="" className="h-9 w-9 rounded-lg sm:h-11 sm:w-11" />
        <span className="mt-1.5 text-sm font-bold text-white">Bidcore</span>
      </div>

      <Node className="left-0 top-[8%]" icon={<Building2 className="h-5 w-5" />} label="EPC Companies" />
      <Node className="right-0 top-[8%]" icon={<HardHat className="h-5 w-5" />} label="General Contractors" />
      <Node className="bottom-[8%] left-0" icon={<Wrench className="h-5 w-5" />} label="Subcontractors" />
      <Node className="bottom-[8%] right-0" icon={<Truck className="h-5 w-5" />} label="Material Suppliers" />
    </div>
  );
}

function Node({ className, icon, label }: { className: string; icon: ReactNode; label: string }) {
  return (
    <div className={`absolute flex w-[37%] flex-col items-center rounded-xl border border-white/10 bg-white px-2 py-3 text-center shadow-xl ${className}`}>
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-50 text-orange-600">{icon}</span>
      <span className="mt-1.5 text-[11px] font-semibold leading-tight text-brand-navy sm:text-xs">{label}</span>
    </div>
  );
}

/** A construction skyline with two tower cranes, used faintly behind sections. */
export function Skyline({ className = "" }: { className?: string }) {
  return (
    // Stretched to its box ("none"), never cropped: cropping cut the cranes' jibs off on wide screens.
    <svg viewBox="0 0 1200 180" preserveAspectRatio="none" className={`pointer-events-none ${className}`} aria-hidden="true">
      <g fill="currentColor">
        <path d="M0 180V132h60v-28h46v28h30V86h58v94h40v-64h52v-22h30v86h46V72h70v108h36v-46h64v46h40V100h44V78h28v22h20v80h52v-58h70v58h38V66h62v114h40v-40h56v40h42V96h74v84h40v-56h70v56z" />
      </g>
      <g stroke="currentColor" strokeWidth="4" fill="none">
        {/* tower cranes: mast, jib, counter-jib, tie cables and hook */}
        <path d="M345 180V22M345 22h150M345 22h-48M345 4v18M345 4l112 18M345 4l-40 18M470 22v34" />
        <path d="M905 180V34M905 34H775M905 34h46M905 16v18M905 16L808 34M905 16l38 18M800 34v42" />
      </g>
      <g fill="currentColor">
        <rect x="460" y="56" width="20" height="14" />
        <rect x="789" y="76" width="22" height="14" />
        <rect x="286" y="22" width="22" height="16" />
        <rect x="940" y="34" width="22" height="16" />
      </g>
    </svg>
  );
}

/** Your tender in the middle, an email invitation going out to contractors of different trades. */
export function InviteGraphic() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-sm" role="img" aria-label="One tender sent as email invitations to contractors of different trades">
      <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <circle cx="200" cy="200" r="150" fill="none" stroke="#fdba74" strokeDasharray="4 8" strokeWidth="2" />
        <path d="M200 200L200 50M200 200L350 200M200 200L200 350M200 200L50 200" stroke="#fdba74" strokeWidth="2" />
      </svg>

      <div className="absolute left-1/2 top-1/2 w-[46%] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
        <span className="text-[10px] font-bold uppercase tracking-wider text-orange-600">Your tender</span>
        <span className="mt-2 block h-2.5 w-full rounded bg-slate-800" />
        <span className="mt-1.5 block h-2.5 w-2/3 rounded bg-slate-800" />
        <span className="mt-3 block h-2 w-full rounded bg-slate-200" />
        <span className="mt-1.5 block h-2 w-5/6 rounded bg-slate-200" />
        <span className="mt-3 flex items-center gap-1.5 rounded-md bg-orange-50 px-2 py-1.5 text-[10px] font-semibold text-orange-700">
          <Mail className="h-3 w-3 shrink-0" /> Email invitation
        </span>
      </div>

      <Channel className="left-1/2 top-[12.5%]" color="#0A66C2" label="Civil">
        <HardHat className="h-6 w-6" />
      </Channel>
      <Channel className="left-[87.5%] top-1/2" color="#16a34a" label="Electrical">
        <Zap className="h-6 w-6" />
      </Channel>
      <Channel className="left-1/2 top-[87.5%]" color="#ea580c" label="Plumbing">
        <Wrench className="h-6 w-6" />
      </Channel>
      <Channel className="left-[12.5%] top-1/2" color="#171a20" label="Finishing">
        <PaintRoller className="h-6 w-6" />
      </Channel>
    </div>
  );
}

function Channel({ className, color, label, children }: { className: string; color: string; label: string; children: ReactNode }) {
  return (
    <div className={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center ${className}`}>
      <span className="flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg ring-4 ring-white" style={{ backgroundColor: color }}>
        {children}
      </span>
      <span className="mt-1 whitespace-nowrap rounded bg-white px-1.5 text-xs font-semibold text-slate-700">{label}</span>
    </div>
  );
}

/** Your own network: you in the middle, the businesses you know (grey) and the new ones you can discover (orange). */
export function GrowNetworkGraphic() {
  const known = [
    [170, 80],
    [90, 190],
    [165, 300],
  ];
  const discovered = [
    [330, 55],
    [420, 140],
    [440, 255],
    [345, 340],
    [300, 195],
  ];
  return (
    <svg viewBox="0 0 500 390" className="mx-auto w-full max-w-md" role="img" aria-label="Your network growing beyond the businesses you already know">
      <g stroke="#64748b" strokeWidth="2.5">
        {known.map(([x, y]) => (
          <path key={`${x}-${y}`} d={`M200 195L${x} ${y}`} />
        ))}
      </g>
      <g stroke="#fb923c" strokeWidth="2" strokeDasharray="5 6">
        {discovered.map(([x, y]) => (
          <path key={`${x}-${y}`} d={`M200 195L${x} ${y}`} />
        ))}
        <path d="M330 55L420 140L440 255L345 340" fill="none" strokeOpacity="0.4" />
      </g>
      <circle cx="200" cy="195" r="40" fill="#f97316" />
      <text x="200" y="201" textAnchor="middle" fontSize="17" fontWeight="700" fill="#fff">
        You
      </text>
      {known.map(([x, y]) => (
        <Company key={`${x}-${y}`} x={x} y={y} fill="#475569" />
      ))}
      {discovered.map(([x, y]) => (
        <Company key={`${x}-${y}`} x={x} y={y} fill="#ea580c" />
      ))}
    </svg>
  );
}

// A company in the network, drawn as a small building in a circle.
function Company({ x, y, fill }: { x: number; y: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="25" fill={fill} />
      <path d="M-10 11V-9h13v20zM3-2h8v13H3z" fill="#fff" />
      <path d="M-7-6h2v3h-2zM-2-6h2v3h-2zM-7 0h2v3h-2zM-2 0h2v3h-2z" fill={fill} />
    </g>
  );
}
