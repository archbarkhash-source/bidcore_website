import type { Metadata } from "next";
import ContractorsList, { type SP } from "@/components/ContractorsList";

export const dynamic = "force-dynamic"; // signed-in members get real contacts: never cache

export const metadata: Metadata = {
  title: "Find Contractors in India | Bidcore Contractor Directory",
  description: "Find contractors, subcontractors, consultants, architects, developers and suppliers by trade, city or pincode in the Bidcore contractor directory.",
  alternates: { canonical: "/contractors" },
};

export default async function ContractorsPage({ searchParams }: { searchParams: Promise<SP> }) {
  return <ContractorsList sp={await searchParams} />;
}
