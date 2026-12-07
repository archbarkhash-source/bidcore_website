// The category pages of the company directory: /contractors/<slug>. Each is the directory filtered by one company type or one city.
export interface ContractorCategory {
  slug: string;
  title: string; // the page heading
  description: string;
  filter: { type?: string; city?: string };
}

export const CONTRACTOR_CATEGORIES: ContractorCategory[] = [
  { slug: "epc-contractors", title: "EPC Contractors", description: "EPC contractors listed on Bidcore: engineering, procurement and construction companies for buildings and infrastructure.", filter: { type: "EPC Contractor" } },
  { slug: "subcontractors", title: "Subcontractors", description: "Subcontractors and specialty contractors listed on Bidcore: steel, MEP, formwork, waterproofing, piling and more.", filter: { type: "Subcontractor" } },
  { slug: "design-build-contractors", title: "Design-Build Contractors", description: "Design-build and turnkey contractors listed on Bidcore.", filter: { type: "Design-Build Contractor" } },
  { slug: "consultants-pmc", title: "Consultants and PMC", description: "Construction consultants and project management consultants listed on Bidcore.", filter: { type: "Consultant / PMC" } },
  { slug: "architects", title: "Architects", description: "Architects and architecture firms listed on Bidcore.", filter: { type: "Architect" } },
  { slug: "developers", title: "Developers", description: "Real estate developers listed on Bidcore.", filter: { type: "Developer" } },
  { slug: "suppliers", title: "Suppliers", description: "Construction material and equipment suppliers listed on Bidcore.", filter: { type: "Supplier" } },
  { slug: "mumbai", title: "Companies in Mumbai", description: "Contractors and other construction companies in Mumbai, listed on Bidcore.", filter: { city: "Mumbai" } },
  { slug: "delhi", title: "Companies in Delhi", description: "Contractors and other construction companies in Delhi, listed on Bidcore.", filter: { city: "Delhi" } },
];

export const categoryOf = (slug: string) => CONTRACTOR_CATEGORIES.find((c) => c.slug === slug);
