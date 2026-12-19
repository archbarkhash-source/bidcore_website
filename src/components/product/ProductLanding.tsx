import { productLogo } from "@/lib/product-logos";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronRight, X } from "lucide-react";
import { BiddersBoardGraphic } from "@/components/graphics/TenderConnectGraphics";
import { BeforeAfterGraphic, StepGraphic } from "@/components/graphics/TenderConnectSteps";
import { ProcurementGraphic, ProjectGraphic, SiteGraphic, TenderManagementGraphic } from "@/components/graphics/ProductGraphics";
import CtaText from "@/components/product/CtaText";
import type { Capability, Cta, FeatureStatus, ProductPage, Workflow } from "@/lib/product-pages";

// Shared landing page for every BidcoreAI product. Content lives in lib/product-pages.ts; the site header and footer come from the root layout.

export default function ProductLanding({ page }: { page: ProductPage }) {
  const hasPlanned = page.capabilities.some((c) => c.status === "planned");

  return (
    <div className="bg-white">
      <Hero page={page} />
      <ValueProps items={page.valueProps} />
      {page.getIt && <GetIt getIt={page.getIt} />}
      {page.editions && <Editions editions={page.editions} />}
      {page.problem && <Problem problem={page.problem} />}
      {page.guide && <Guide guide={page.guide} />}
      <Audiences items={page.audiences} />
      <Capabilities page={page} showLegend={hasPlanned} />
      {page.workflows.length > 0 && <Workflows items={page.workflows} />}
      <Benefits heading={page.benefitsHeading} items={page.benefits} />
      <Access access={page.access} />
      <Faq items={page.faqs} />
      <FinalCta cta={page.finalCta} />
    </div>
  );
}

// ── Buttons ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function CtaLink({ cta, variant }: { cta: Cta; variant: "solid" | "outline" | "dark" | "ghost-dark" }) {
  const styles = {
    solid: "bg-white text-brand-navy hover:bg-slate-200",
    outline: "border border-white/60 text-white hover:bg-white/10",
    dark: "bg-brand-accent text-white hover:bg-brand-accent-light",
    "ghost-dark": "border border-slate-300 text-brand-navy hover:border-slate-400",
  }[variant];
  const cls = `w-full justify-center sm:w-auto inline-flex items-center gap-2 rounded-sm px-5 py-3 text-sm font-semibold uppercase tracking-wider transition ${styles}`;
  // a download address answers with the file (or the sign-in page), so it is never a client-side link: the page would otherwise ask for it in advance, and that counts as a download
  const external = /^https?:\/\//.test(cta.href) || cta.href.startsWith("#") || cta.href.startsWith("/download/");
  // Sign-up, sign-in and in-page anchors are full navigations / hash jumps; everything else is a client-side link.
  return external ? (
    <a href={cta.href} className={cls}>
      <CtaText label={cta.label} signedInLabel={cta.signedInLabel} />
    </a>
  ) : (
    <Link href={cta.href} className={cls}>
      <CtaText label={cta.label} signedInLabel={cta.signedInLabel} />
    </Link>
  );
}

// ── Sections ─────────────────────────────────────────────────────────────────────────────────────────────────────────

function Hero({ page }: { page: ProductPage }) {
  const { primary, secondary, tertiary, demo } = page.ctas;
  return (
    <section className="relative overflow-hidden bg-brand-navy text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_40%,rgba(251,191,36,0.10),transparent_55%)]" />
      <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.25fr_1fr] lg:items-center lg:py-20">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- plain img, matching the header logo */}
            <img src="/images/bidcoreai-logo.png" alt="BidcoreAI" width={395} height={100} className="h-8 w-auto rounded-md" />
          </div>
          <h1 className="mt-4 text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl">
            {productLogo(page.slug) ? (
              <span className="mb-5 mt-6 flex items-center gap-4 sm:gap-5">
                {/* eslint-disable-next-line @next/next/no-img-element -- a small local tile */}
                <img src={productLogo(page.slug)!} alt="" width={132} height={132} className="h-[132px] w-[132px] shrink-0 rounded-[28px] border border-white/20 shadow-lg shadow-black/30" />
                <span className="text-3xl font-bold tracking-tight text-white sm:text-5xl">{page.name}</span>
              </span>
            ) : (
              <span className="mb-3 block text-lg font-semibold tracking-normal text-amber-300 sm:text-xl">{page.name}</span>
            )}
            {page.headline}
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-200">{page.intro}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <CtaLink cta={primary} variant="solid" />
            {secondary && <CtaLink cta={secondary} variant="outline" />}
            {tertiary && (tertiary.disabled ? (
              <span className="inline-flex w-full justify-center rounded-sm border border-white/30 px-5 py-3 text-sm font-semibold uppercase tracking-wider text-white/60 sm:w-auto">{tertiary.label}</span>
            ) : (
              <CtaLink cta={tertiary} variant="outline" />
            ))}
            {demo && <CtaLink cta={demo} variant="outline" />}
          </div>
        </div>

        {page.screenshot ? (
          // eslint-disable-next-line @next/next/no-img-element -- plain img, matching the header logo (a real product screenshot supplied in lib/product-pages.ts)
          <img src={page.screenshot.src} alt={page.screenshot.alt} className="w-full rounded-lg border border-white/15 shadow-xl" />
        ) : page.visual === "tender-connect" ? (
          <BiddersBoardGraphic />
        ) : page.visual === "tender-management" ? (
          <TenderManagementGraphic />
        ) : page.visual === "project-management" ? (
          <ProjectGraphic />
        ) : page.visual === "procurement-management" ? (
          <ProcurementGraphic />
        ) : page.visual === "site-management" ? (
          <SiteGraphic />
        ) : (
          <div className="rounded-lg border border-white/15 bg-white/5 p-6">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-400">At a glance</p>
            <ul className="mt-4 space-y-3 text-sm text-slate-100">
              {page.atAGlance.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

function ValueProps({ items }: { items: ProductPage["valueProps"] }) {
  return (
    <section className="border-b border-slate-200">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3">
        {items.map((v) => (
          <div key={v.title}>
            <h2 className="text-lg font-semibold text-brand-navy">{v.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{v.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function GetIt({ getIt }: { getIt: NonNullable<ProductPage["getIt"]> }) {
  return (
    <section id="get-it" className="scroll-mt-20 border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-brand-navy">{getIt.heading}</h2>
        <p className="mt-3 max-w-3xl text-slate-600">{getIt.lead}</p>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {getIt.items.map((it) => (
            <div key={it.name} className="flex flex-col rounded-2xl border border-slate-200 bg-slate-50 p-6">
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element -- a small local tile */}
                <img src={it.logo} alt={`${it.name} logo`} width={64} height={64} className="h-16 w-16 shrink-0 rounded-2xl" />
                <h3 className="text-xl font-bold text-brand-navy">{it.name}</h3>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-slate-700">{it.text}</p>
              <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-700">
                {it.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    {pt}
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                {it.cta.disabled ? (
                  <span className="inline-flex w-full justify-center rounded-sm bg-slate-200 px-5 py-3 text-sm font-semibold uppercase tracking-wider text-slate-500 sm:w-auto">{it.cta.label}</span>
                ) : (
                  <CtaLink cta={it.cta} variant="dark" />
                )}
                {it.second && <CtaLink cta={it.second} variant="ghost-dark" />}
              </div>
              {it.note && <p className="mt-3 text-xs leading-relaxed text-slate-500">{it.note}</p>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Editions({ editions }: { editions: NonNullable<ProductPage["editions"]> }) {
  const { items, compare } = editions;
  return (
    <section id="editions" className="scroll-mt-20 border-b border-slate-200 bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-brand-navy">{editions.heading}</h2>
        <p className="mt-3 max-w-3xl text-slate-600">{editions.lead}</p>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {items.map((e) => (
            <div key={e.name} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element -- a small local tile */}
                <img src={e.logo} alt={`${e.name} logo`} width={96} height={96} className="h-24 w-24 shrink-0 rounded-[20px]" />
                <div>
                  <h3 className="text-2xl font-bold text-brand-navy">{e.name}</h3>
                  <p className="text-sm font-medium text-amber-700">{e.tagline}</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-slate-700">{e.definition}</p>
              <p className="mt-3 text-sm text-slate-600"><span className="font-semibold text-brand-navy">Best for: </span>{e.bestFor}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-[30rem] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100 text-brand-navy">
                <th scope="col" className="px-4 py-3 font-semibold">What you get</th>
                {items.map((e) => (
                  <th key={e.name} scope="col" className="w-28 px-4 py-3 text-center font-semibold">{e.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {compare.map((r) => (
                <tr key={r.feature} className="border-b border-slate-100 last:border-0">
                  <th scope="row" className="px-4 py-3 font-normal text-slate-700">{r.feature}</th>
                  {r.values.map((v, i) => (
                    <td key={i} className="px-4 py-3 text-center">
                      {v === true ? (
                        <CheckCircle2 className="mx-auto h-5 w-5 text-emerald-600" aria-label="Included" />
                      ) : v === false ? (
                        <span className="text-slate-300" aria-label="Not included">—</span>
                      ) : (
                        <span className="text-slate-700">{v}</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function Problem({ problem }: { problem: NonNullable<ProductPage["problem"]> }) {
  return (
    <section className="bg-brand-navy text-white">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-400">The problem</p>
        <h2 className="mt-3 max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">{problem.heading}</h2>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-slate-300">{problem.lead}</p>
        <div className="mt-10 rounded-2xl bg-[#F6F7F9] p-4 sm:p-6">
          <BeforeAfterGraphic />
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {problem.points.map((p) => (
            <div key={p.title} className="rounded-lg border border-white/15 bg-white/5 p-5">
              <h3 className="font-semibold text-white">{p.title}</h3>
              <p className="mt-3 flex items-start gap-2 text-sm text-slate-400">
                <X className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden />
                {p.pain}
              </p>
              <p className="mt-2 flex items-start gap-2 text-sm text-slate-100">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden />
                {p.fix}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Guide({ guide }: { guide: NonNullable<ProductPage["guide"]> }) {
  return (
    <section className="bg-white">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-brand-navy">{guide.heading}</h2>
        <p className="mt-3 max-w-2xl text-lg text-slate-600">{guide.lead}</p>
        {guide.analogy && <p className="mt-4 max-w-2xl rounded-lg border-l-4 border-orange-500 bg-orange-50 px-4 py-3 text-lg font-medium text-slate-800">{guide.analogy}</p>}

        {/* jump to the track for your kind of company */}
        <div className="mt-8 flex flex-wrap gap-3">
          {guide.tracks.map((tr) => (
            <a key={tr.id} href={`#guide-${tr.id}`} className="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-brand-navy hover:border-brand-navy">
              {tr.audience}
            </a>
          ))}
        </div>

        {guide.tracks.map((tr, ti) => (
          <div key={tr.id} id={`guide-${tr.id}`} className={`scroll-mt-32 ${ti === 0 ? "mt-12" : "mt-20 border-t border-slate-200 pt-16"}`}>
            <p className="inline-block rounded-full bg-brand-navy px-4 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-amber-300">{tr.audience}</p>
            <h3 className="mt-4 text-2xl font-bold text-brand-navy sm:text-3xl">{tr.headline}</h3>
            <p className="mt-2 max-w-2xl text-lg text-slate-600">{tr.text}</p>
            {/* one straight sequence: the number and the words on the left, the picture on the right, joined by a line */}
            <ol className="relative mt-10 space-y-12 border-l-2 border-orange-200 pl-8 sm:pl-12">
              {tr.steps.map((s, i) => (
                <li key={s.title} className="relative grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
                  <span className="absolute -left-[3.15rem] -top-1 flex h-10 w-10 items-center justify-center rounded-full bg-orange-500 text-lg font-bold text-white ring-4 ring-white sm:-left-[4.05rem]">{i + 1}</span>
                  <div>
                    <h4 className="text-2xl font-bold text-brand-navy">{s.title}</h4>
                    <p className="mt-2 max-w-md text-lg leading-relaxed text-slate-600">{s.text}</p>
                  </div>
                  <StepGraphic kind={s.graphic} />
                </li>
              ))}
            </ol>
            {tr.note && <p className="mt-8 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-700">{tr.note}</p>}
          </div>
        ))}
        <p className="mt-10 text-center text-xs text-slate-400">Pictures are illustrations of the screens, not screenshots.</p>
      </div>
    </section>
  );
}

function Audiences({ items }: { items: ProductPage["audiences"] }) {
  return (
    <section className="bg-[#F6F7F9]">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-brand-navy">Who it is for</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {items.map((a) => (
            <div key={a.title} className="rounded-lg border border-slate-200 bg-white p-6">
              <h3 className="font-semibold text-brand-navy">{a.title}</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
                {a.points.map((p) => (
                  <li key={p} className="flex items-start gap-2">
                    <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// Only features that are not built yet are marked; everything else carries no label.
function StatusChip({ status }: { status: FeatureStatus }) {
  if (status !== "planned") return null;
  return <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-300">Planned</span>;
}

function FeatureCard({ c }: { c: Capability }) {
  return (
    <div className={`rounded-lg border bg-white p-6 ${c.status === "planned" ? "border-dashed border-slate-300" : "border-slate-200"}`}>
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-navy text-amber-400">
          <c.icon className="h-5 w-5" />
        </span>
        <StatusChip status={c.status} />
      </div>
      <h3 className="mt-4 font-semibold text-brand-navy">{c.title}</h3>
      <p className="mt-1.5 text-sm font-medium text-slate-800">{c.problem}</p>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{c.body}</p>
    </div>
  );
}

function Capabilities({ page, showLegend }: { page: ProductPage; showLegend: boolean }) {
  return (
    <section id="capabilities" className="scroll-mt-20">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-brand-navy">{page.capabilitiesHeading}</h2>
        {showLegend && (
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">
            <strong className="font-semibold text-slate-800">Planned</strong> features are not built yet and are not available.
          </p>
        )}
        {page.capabilityGroups ? (
          page.capabilityGroups.map((g, gi) => (
            <div key={g.name} className="mt-10">
              <div className="flex items-start gap-4">
                <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-500 text-sm font-bold text-white">{gi + 1}</span>
                <div>
                  <h3 className="text-2xl font-bold tracking-tight text-brand-navy">{g.name}</h3>
                  <p className="mt-1 max-w-3xl text-slate-600">{g.lead}</p>
                </div>
              </div>
              <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {page.capabilities
                  .filter((c) => c.group === g.name)
                  .map((c) => (
                    <FeatureCard key={c.title} c={c} />
                  ))}
              </div>
            </div>
          ))
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {page.capabilities.map((c) => (
              <FeatureCard key={c.title} c={c} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Workflows({ items }: { items: Workflow[] }) {
  return (
    <section className="border-t border-slate-200 bg-[#F6F7F9]">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-brand-navy">How it works</h2>
        <div className="mt-8 space-y-8">
          {items.map((w) => (
            <div key={w.audience}>
              <h3 className="font-semibold text-brand-navy">{w.audience}</h3>
              <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                {w.steps.map((step, i) => (
                  <li key={step} className="relative rounded-lg border border-slate-200 bg-white p-4">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-navy text-xs font-bold text-white">{i + 1}</span>
                    <p className="mt-3 text-sm font-medium text-slate-800">{step}</p>
                  </li>
                ))}
              </ol>
              {w.note && <p className="mt-3 max-w-3xl text-sm text-slate-600">{w.note}</p>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Benefits({ heading, items }: { heading: string; items: string[] }) {
  return (
    <section>
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <h2 className="max-w-2xl text-3xl font-bold tracking-tight text-brand-navy">{heading}</h2>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {items.map((b) => (
            <li key={b} className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              {b}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Access({ access }: { access: ProductPage["access"] }) {
  return (
    <section className="bg-brand-navy text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-400">{access.label ?? "Pricing and access"}</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{access.heading}</h2>
          <p className="mt-4 max-w-lg leading-relaxed text-slate-300">{access.body}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            {access.ctas.map((c, i) => (
              <CtaLink key={c.label} cta={c} variant={i === 0 ? "solid" : "outline"} />
            ))}
          </div>
        </div>
        <ul className="space-y-3 rounded-lg border border-white/15 bg-white/5 p-6 text-sm">
          {access.rows.map(([a, b]) => (
            <li key={a} className="flex items-start justify-between gap-4 border-b border-white/10 pb-3 last:border-0 last:pb-0">
              <span className="flex items-start gap-2 text-slate-100">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                {a}
              </span>
              <span className="max-w-[48%] text-right text-slate-400">{b}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Faq({ items }: { items: ProductPage["faqs"] }) {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <h2 className="text-3xl font-bold tracking-tight text-brand-navy">Frequently asked questions</h2>
      <div className="mt-8 divide-y divide-slate-200 border-y border-slate-200">
        {items.map((f) => (
          <details key={f.q} className="group py-5">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-1 font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">
              {f.q}
              <span className="text-xl leading-none text-slate-400 transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 leading-relaxed text-slate-600">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function FinalCta({ cta }: { cta: ProductPage["finalCta"] }) {
  return (
    <section className="border-t border-slate-200 bg-[#F6F7F9]">
      <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-brand-navy">{cta.heading}</h2>
        <p className="mx-auto mt-3 max-w-xl text-slate-600">{cta.body}</p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          {cta.ctas.map((c, i) => (
            <CtaLink key={c.label} cta={c} variant={i === 0 ? "dark" : "ghost-dark"} />
          ))}
        </div>
        <p className="mt-6 text-sm text-slate-500">
          Looking for the full product list?{" "}
          <Link href="/pricing" className="inline-flex items-center gap-1 font-medium text-brand-accent hover:underline">
            Compare products and pricing <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </p>
      </div>
    </section>
  );
}
