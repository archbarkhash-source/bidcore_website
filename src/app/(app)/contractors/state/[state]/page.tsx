import { notFound, permanentRedirect } from "next/navigation";
import { loadIndex } from "@/lib/seo-directory";

// The earlier address of a state page (/contractors/state/maharashtra) is now /contractors/<state>.
export const revalidate = 600;

export default async function OldStatePage({ params }: { params: Promise<{ state: string }> }) {
  const slug = (await params).state;
  const idx = await loadIndex();
  if (idx.states.has(slug)) permanentRedirect(`/contractors/${slug}`);
  notFound();
}
