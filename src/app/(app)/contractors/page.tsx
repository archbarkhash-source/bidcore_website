import type { Metadata } from "next";
import ContractorsList, { type SP } from "@/components/ContractorsList";
import DirectoryBrowse from "@/components/DirectoryBrowse";

export const dynamic = "force-dynamic"; // signed-in members get real contacts: never cache

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  // a search, a filter or a page of the list is not a page of its own: it points back to /contractors and is kept out of search results
  const searched = Object.values(await searchParams).some((v) => (Array.isArray(v) ? v.length : Boolean(v)));
  return {
    title: "Find Contractors in India | Bidcore Contractor Directory",
    description: "Find contractors, subcontractors, consultants, architects, developers and suppliers by trade, city or pincode in the Bidcore contractor directory.",
    alternates: { canonical: "/contractors" },
    ...(searched ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function ContractorsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const searched = Object.values(sp).some((v) => (Array.isArray(v) ? v.length : Boolean(v)));
  return (
    <>
      <ContractorsList sp={sp} />
      {!searched && <DirectoryBrowse />}
    </>
  );
}
