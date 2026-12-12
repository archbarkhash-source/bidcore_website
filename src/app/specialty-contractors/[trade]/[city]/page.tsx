import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SpecialtyLanding, { relatedTo } from "@/components/SpecialtyLanding";
import { listDirectory } from "@/lib/directory";
import { tradeCities } from "@/lib/specialty";
import { specialtyOf, specialtyPath, specialtyText } from "@/lib/specialty-trades";

export const revalidate = 600;

// A trade in one city, only where a listed company does that trade there: a city with no company has no page (a thin page would not rank and is not worth publishing).
async function resolve(trade: string, city: string) {
  const p = specialtyOf(trade);
  if (!p) return null;
  const cities = await tradeCities();
  const here = (cities.get(p.slug) ?? []).find((c) => c.slug === city);
  return here ? { p, here, cities: cities.get(p.slug) ?? [] } : null;
}

export async function generateMetadata({ params }: { params: Promise<{ trade: string; city: string }> }): Promise<Metadata> {
  const { trade, city } = await params;
  const r = await resolve(trade, city);
  if (!r) return { title: "Specialty contractors | Bidcore", robots: { index: false, follow: false } };
  const t = specialtyText(r.p, r.here.city);
  return { title: t.title, description: t.description, alternates: { canonical: specialtyPath(r.p, r.here.slug) }, openGraph: { title: t.title, description: t.description, type: "website", siteName: "Bidcore", locale: "en_IN" } };
}

export default async function SpecialtyCityPage({ params }: { params: Promise<{ trade: string; city: string }> }) {
  const { trade, city } = await params;
  const r = await resolve(trade, city);
  if (!r) notFound();
  const res = await listDirectory({ trades: r.p.terms, city: r.here.city, page: 1, page_size: 12 }, false);
  const data = res.ok ? res.data : null;
  if (!data || data.total === 0) notFound();
  return <SpecialtyLanding page={r.p} city={r.here.city} items={data.items} total={data.total} cities={r.cities} related={relatedTo(r.p)} />;
}
