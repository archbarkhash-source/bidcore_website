// The "Tender Connect user" badge: our "bi" mark in a dark rounded square, then the label. Shown on a company that has a Tender Connect account, a free trial included.
export function BiMark({ className = "h-4 w-4 text-[9px]" }: { className?: string }) {
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-[4px] bg-brand-accent font-bold lowercase leading-none tracking-tight text-white ${className}`}>
      bi
    </span>
  );
}

export default function TenderConnectBadge({ className = "" }: { className?: string }) {
  return (
    <span title="Uses Bidcore Tender Connect" className={`inline-flex items-center gap-1 rounded-full bg-slate-100 py-0.5 pl-1 pr-2 text-xs font-semibold text-brand-navy ${className}`}>
      <BiMark />
      Tender Connect user
    </span>
  );
}
