// Content of the "Compare Takeoff and Estimating Software" page (also built for bidcoreai.com, from tools/compare-data.js there).
// Cell values: "y" = tick, "y|text" = tick with a note, "n" = not included, anything else is shown as text.
// The competitor cells come from the brief supplied for this page ("publicly documented capabilities as of December 15, 2026"). They are NOT
// independently verified: review them before the page is published. No price is shown for Scale or Scale+ until their release.
export const COMPARE_AS_OF = "December 15, 2026";

export const COMPARE_COLS = ["Scale", "Scale Plus", "Trimble Accubid", "RIB CostX", "Bluebeam Revu", "PlanSwift", "On-Screen Takeoff"] as const;

export const COMPARE_ROWS: string[][] = [
  ["Desktop software", "y", "y", "Classic edition", "y", "y", "y", "y"],
  ["2D quantity takeoff", "y", "y", "y", "y", "y", "y", "y"],
  ["AI Auto Detection", "y", "y", "y", "Not confirmed", "Selected tools", "y", "y"],
  ["Automated quantity takeoff", "y", "y", "y", "CAD/BIM", "Selected tools", "y", "y"],
  ["Project-wide AI Run", "Planned", "Planned", "Not confirmed", "Not confirmed", "Not confirmed", "Not confirmed", "Not confirmed"],
  ["Length, area and count measurements", "y", "y", "y", "y", "y", "y", "y"],
  ["Custom material assemblies", "y", "y", "y", "Rate libraries", "Limited", "y", "Via Quick Bid"],
  ["Formula-based calculations", "y", "y", "y", "y", "Selected tools", "y", "Selected tools"],
  ["Material quantity reports", "y", "y", "y", "y", "y", "y", "y"],
  ["Integrated cost estimating", "n", "y", "y", "y", "Excel-linked", "y", "Via Quick Bid"],
  ["Material, labour and equipment costing", "n", "y", "y", "y", "External workflow", "y", "Via Quick Bid"],
  ["Country-specific costing standards", "y|US and India", "y|US and India", "Product-specific", "Configurable", "External workflow", "Configurable", "Configurable"],
  ["Local project storage", "y", "y", "Classic edition", "Desktop edition", "y", "y", "y"],
  ["3D/BIM takeoff", "Not confirmed", "Not confirmed", "Product-dependent", "y", "Limited", "2D focused", "2D focused"],
];

export const COMPARE_NOTE =
  "AI functionality may depend on the competitor's subscription tier or additional modules. Product and company names belong to their owners, and Bidcore is not affiliated with them.";

export const COMPARE_POSITION: [string, string, string][] = [
  ["Trimble", "Specialist electrical and MEP estimating", "Accessible multi-trade takeoff and estimating"],
  ["RIB CostX", "Professional quantity surveying and BIM estimating", "Simplified 2D takeoff and assembly-based estimating"],
  ["Bluebeam", "PDF measurement, markup and collaboration", "A dedicated quantity and material calculation workflow"],
  ["PlanSwift", "Custom assemblies and integrated estimating", "Simplified assembly creation and project-wide automation"],
  ["On-Screen Takeoff", "Professional digital takeoff and AI automation", "Integrated takeoff and estimating within Scale Plus"],
];

export const COMPARE_POINTS: [string, string, string][] = [
  ["AI Auto Detection", "Automatically identify supported construction elements and generate measurable quantities directly from drawings.", ""],
  ["Project-wide AI Run", "Process construction drawings across multiple sheets and supported trade categories through a unified workflow.", "Planned"],
  ["Up to 70% time saving*", "Reduce repetitive measuring, counting and quantity calculation tasks.", ""],
  ["Simplified Assembly Builder", "Create reusable formula-based assemblies for concrete, rebar, framing, drywall, roofing, electrical, MEP and other construction trades.", ""],
  ["Integrated Cost Estimating", "Convert measured quantities into detailed construction estimates using material, labour, equipment and custom cost assemblies in Scale Plus.", ""],
  ["Desktop performance and data control", "Work locally, manage your own project files and reduce dependency on cloud-based workflows.", ""],
  ["Seamless upgrade", "Start with Scale and upgrade to Scale Plus for cost estimating without recreating your existing takeoff projects.", ""],
];

export const COMPARE_FOOTNOTE = "* Target time saving compared with conventional manual takeoff workflows. Actual time saved varies with the project and the drawings.";

export const COMPARE_FAQ: [string, string][] = [
  ["How does Scale compare with other takeoff software?", "Scale is takeoff: precision measurement, AI Auto Detection, automated quantity takeoff, custom assemblies and material quantity reports, in Windows desktop software. Scale Plus adds integrated cost estimating on country-specific costing standards."],
  ["Is the comparison independent?", `It is based on publicly documented capabilities of each product as of ${COMPARE_AS_OF}, and the product specifications of Scale and Scale Plus. Features and tiers change, so check each vendor for the current position.`],
  ["Which countries do the costing standards cover?", "Scale and Scale Plus cover the United States and India. In India that means CPWD, CPWD E&M and MoRTH codes, or your own rates. Takeoff itself works on drawings from anywhere."],
];
