import type { Metadata } from "next";
import ContractorsList, { type SP } from "@/components/ContractorsList";

export const dynamic = "force-dynamic"; // signed-in members get real contacts: never cache

export const metadata: Metadata = {
  title: "Find Contractors and Construction Companies | Bidcore",
  description: "Contractors, consultants and PMC, architects, developers and suppliers listed on Bidcore.",
  alternates: { canonical: "/contractors" },
};

export default async function ContractorsPage({ searchParams }: { searchParams: Promise<SP> }) {
  return <ContractorsList sp={await searchParams} />;
}
