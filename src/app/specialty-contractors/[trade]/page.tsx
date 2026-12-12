import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SpecialtyLanding, { relatedTo } from "@/components/SpecialtyLanding";
import { listDirectory } from "@/lib/directory";
import { tradeCities } from "@/lib/specialty";
import { SPECIALTY_PAGES, specialtyOf, specialtyPath, specialtyText } from "@/lib/specialty-trades";

export const revalidate = 600;
export const dynamicParams = false; // only the listed trades exist; any other address is a 404

export const generateStaticParams = () => SPECIALTY_PAGES.map((p) => ({ trade: p.slug }));

export async function generateMetadata({ params }: { params: Promise<{ trade: string }> }): Promise<Metadata> {
  const p = specialtyOf((await params).trade);
  if (!p) return { title: "Specialty contractors | Bidcore", robots: { index: false, follow: false } };
  const t = specialtyText(p);
  // a trade nobody has listed yet is a thin page: kept out of search results until a company lists it (this switches itself on, the page is rebuilt every 10 minutes)
  const listed = ((await tradeCities()).get(p.slug)?.length ?? 0) > 0;
  return { title: t.title, description: t.description, alternates: { canonical: specialtyPath(p) }, ...(listed ? {} : { robots: { index: false, follow: true } }), openGraph: { title: t.title, description: t.description, type: "website", siteName: "Bidcore", locale: "en_IN" } };
}

export default async function SpecialtyTradePage({ params }: { params: Promise<{ trade: string }> }) {
  const p = specialtyOf((await params).trade);
  if (!p) notFound();
  const [res, cities] = await Promise.all([listDirectory({ trades: p.terms, page: 1, page_size: 12 }, false), tradeCities()]);
  const data = res.ok ? res.data : null;
  return <SpecialtyLanding page={p} items={data?.items ?? []} total={data?.total ?? 0} cities={cities.get(p.slug) ?? []} related={relatedTo(p)} />;
}
