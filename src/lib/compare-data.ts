// Content of the "Compare Takeoff and Estimating Software" page (also built for bidcoreai.com, from tools/compare-data.js there).
// A row ["#", "Title"] is a group heading. Cell values: "y" = tick, "y|text" = tick with a note, "n" = not included, anything else is shown as text.
// The competitor cells come from the brief supplied for this page ("publicly documented capabilities as of December 15, 2026"). They are NOT
// independently verified: review them before the page is published. No price is shown for Scale or Scale+ until their release.
export const COMPARE_AS_OF = "December 15, 2026";

export const COMPARE_COLS = ["Scale", "Scale Plus", "Trimble Accubid", "RIB CostX", "Bluebeam Revu", "PlanSwift", "OST"] as const;

export const COMPARE_ROWS: string[][] = [
  ["#", "Ease of Use & Workflow Simplicity"],
  ["Simplified takeoff workflow", "Simplified", "Simplified", "Not rated", "Not rated", "Not rated", "Not rated", "Not rated"],
  ["Easy assembly building", "Simplified formula builder", "Simplified formula builder", "Not rated", "Not rated", "Not rated", "Not rated", "Not rated"],
  ["Simplified cost estimating", "n", "Simplified", "Not rated", "Not rated", "Not rated", "Not rated", "Not rated"],
  ["#", "Takeoff Capabilities"],
  ["Manual quantity takeoff", "y", "y", "y", "y", "y", "y", "y"],
  ["Length, area and count measurements", "y", "y", "Count and length", "y", "y", "y", "y"],
  ["Multi-trade takeoff", "y", "y", "MEP focused", "y", "y", "y", "y"],
  ["Metric and imperial units", "y*", "y*", "Not confirmed", "Not confirmed", "Not confirmed", "y", "y"],
  ["3D/BIM takeoff", "n", "n", "Not confirmed", "y", "Not confirmed", "Not confirmed", "Not native"],
  ["#", "AI & Automation"],
  ["AI Auto Detection", "y*", "y*", "Selected subscriptions", "Not confirmed", "Visual Search", "y", "Takeoff BOOST"],
  ["Automated quantity takeoff", "y*", "y*", "Selected subscriptions", "From BIM models", "Not confirmed", "y", "Takeoff BOOST"],
  ["Automatic drawing scale", "y*", "y*", "Selected subscriptions", "Not confirmed", "Manual calibration", "y", "Not confirmed"],
  ["Automatic sheet naming", "y*", "y*", "Selected subscriptions", "Not confirmed", "Not confirmed", "Auto Bookmark (links)", "Takeoff BOOST"],
  ["Project-wide AI Run", "y*", "y*", "Plan-set scale and naming", "Not confirmed", "Not confirmed", "Up to 10 pages at a time", "Not confirmed"],
  ["#", "Assembly Building"],
  ["Custom material assemblies", "y", "y", "y", "Not confirmed", "Not confirmed", "Not confirmed", "Via Quick Bid"],
  ["Automatic material calculations from assemblies", "y*", "y*", "y", "Not confirmed", "Not confirmed", "Not confirmed", "Via Quick Bid"],
  ["#", "Cost Estimating"],
  ["Integrated cost estimating", "n", "y", "y", "y", "Not confirmed", "y", "Via Quick Bid"],
  ["Material, labour and equipment costing", "n", "y", "Material and labour", "Not confirmed", "Not confirmed", "Not confirmed", "Via Quick Bid"],
  ["Country-specific costing standards", "n", "y|US and India", "Not confirmed", "Not confirmed", "Not confirmed", "Not confirmed", "Not confirmed"],
  ["#", "Software & Deployment"],
  ["Windows desktop software", "y", "y", "y", "y", "y", "y", "y"],
  ["Local project storage", "y", "y", "Edition dependent", "Not confirmed", "Not confirmed", "Not confirmed", "Not confirmed"],
];

export const COMPARE_NOTE =
  "Competitor information is taken from each vendor's public website and documentation and can change; 'Not confirmed' means we could not confirm it from public vendor documentation, and 'Not rated' means we do not rate competitors on ease of use. AI features can depend on the competitor's subscription tier or add-on modules. Product and company names belong to their owners, and BidcoreAI is not affiliated with them. * Subject to verification in the released desktop software.";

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
