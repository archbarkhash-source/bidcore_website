// The work and business types the search-engine directory pages are made for: /contractors/<state>/<city>/<facet>. A "facet" is one trade (civil, electrical, interior fit-out ...) or one
// company type (EPC contractor, supplier ...). Pure: no database. Each facet names the words companies write on their profile (trades and search keywords) that mean it, so a company is found on the
// page for its work however it spelled it; and the words people type that mean the same thing (fitout = fit-out = interior fit out). Genuinely different trades stay separate facets.
import { TAXONOMY } from "@/lib/contractor-taxonomy";
import { SPECIALTY_PAGES } from "@/lib/specialty-trades";
import { CONTRACTOR_CATEGORIES } from "@/lib/contractor-categories";

const TRANSLATE_FROM = "àáâãäåçèéêëìíîïñòóôõöùúûü";
const TRANSLATE_TO = "aaaaaaceeeeiiiinooooouuuu";

/** The one way a trade, keyword or typed word is compared: lower case, "&" read as "and", accents dropped, everything that is not a letter or digit a single space. The database does the same (NORM_SQL). */
export function normTerm(s: string): string {
  let out = "";
  for (const ch of s.toLowerCase().replace(/&/g, " and ")) {
    const i = TRANSLATE_FROM.indexOf(ch);
    out += i >= 0 ? TRANSLATE_TO[i] : ch;
  }
  return out.replace(/[^a-z0-9]+/g, " ").trim();
}
/** The same normalisation as SQL, for a column or expression `x`. */
export const normSql = (x: string): string => `btrim(regexp_replace(translate(replace(lower(${x}), '&', ' and '), '${TRANSLATE_FROM}', '${TRANSLATE_TO}'), '[^a-z0-9]+', ' ', 'g'))`;

export type FacetKind = "trade" | "type";
export interface Facet {
  slug: string;
  kind: FacetKind;
  /** the page heading: "Civil Contractors" */
  title: string;
  /** inside a sentence: "civil contractors" */
  noun: string;
  category: string;
  /** one sentence about the work, for the opening of each page */
  about: string;
  /** "RCC, building construction, foundations and infrastructure" (after "specializing in") */
  specializing: string;
  /** a trade matches a company that lists one of these words exactly (normalised) */
  exact: string[];
  /** ... or lists a word that contains one of these phrases as whole words ("rcc" finds "rcc & concrete works") */
  phrases: string[];
  /** a type facet matches these stored directory types (lower case) */
  types: string[];
  /** what people type for the same thing (normalised); the facet's title and noun count too */
  synonyms: string[];
}

export interface MainCategory { name: string; slug: string; blurb: string }
export const MAIN_CATEGORIES: MainCategory[] = [
  { name: "Civil Construction", slug: "civil-construction", blurb: "RCC, structural concrete, masonry and general civil works" },
  { name: "Interior Construction", slug: "interior-construction", blurb: "interior fit-out, finishing, commercial and turnkey interiors" },
  { name: "Electrical", slug: "electrical", blurb: "HT/LT work, electrical installation, cabling and substations" },
  { name: "Mechanical", slug: "mechanical", blurb: "HVAC, ventilation and industrial mechanical works" },
  { name: "Plumbing", slug: "plumbing", blurb: "water supply, drainage and sanitation" },
  { name: "Fire Protection", slug: "fire-protection", blurb: "firefighting, fire alarm and sprinkler installation" },
  { name: "Structural Steel", slug: "structural-steel", blurb: "fabrication, erection and pre-engineered buildings" },
  { name: "Infrastructure", slug: "infrastructure", blurb: "roads, highways, bridges, metro and railways" },
  { name: "Foundation", slug: "foundation", blurb: "piling, excavation and earthwork" },
  { name: "Finishes", slug: "finishes", blurb: "painting, flooring, tiling, false ceiling and drywall" },
  { name: "Roofing", slug: "roofing", blurb: "roofing, cladding and waterproofing" },
  { name: "Industrial", slug: "industrial", blurb: "industrial construction, EPC and plant installation" },
  { name: "Renewable Energy", slug: "renewable-energy", blurb: "solar, wind and electrical infrastructure" },
  { name: "General Contractors", slug: "general-contractors", blurb: "building construction and turnkey construction" },
  { name: "Suppliers", slug: "suppliers", blurb: "cement, steel, construction materials and equipment" },
  { name: "Specialty Trades", slug: "specialty-trades", blurb: "décor, furnishing, glass, security and other specialty work" },
  { name: "Business types", slug: "business-types", blurb: "general contractors, EPC companies, subcontractors, developers and suppliers" },
];

const acronym = (s: string) => /[A-Z]{2,}/.test(s);
const nounOf = (title: string): string => title.split(" ").map((w) => (acronym(w) ? w : w.toLowerCase())).join(" ");

interface Def {
  slug: string;
  title: string;
  category: string;
  about: string;
  specializing: string;
  /** concepts of contractor-taxonomy.ts whose words count (exactly) */
  concepts?: string[];
  exact?: string[];
  phrases?: string[];
  /** specialty trades (data.ts SPECIALTIES) whose words also count */
  specialties?: string[];
  synonyms?: string[];
}

const DEFS: Def[] = [
  // ---- Civil Construction
  { slug: "civil-contractors", title: "Civil Contractors", category: "Civil Construction", about: "civil construction: building, structural and general civil works from foundation to finish", specializing: "RCC, building construction, foundations and infrastructure", concepts: ["civil"], phrases: ["civil", "civil works", "civil engineering", "general civil works"], synonyms: ["civil contractor", "civil construction company", "civil construction", "civil works contractor", "civil engineering contractor"] },
  { slug: "rcc-contractors", title: "RCC Contractors", category: "Civil Construction", about: "reinforced concrete work: footings, columns, slabs, shear walls and cast-in-place structures", specializing: "RCC structures, structural concrete, slabs and columns", concepts: ["rcc"], phrases: ["rcc", "reinforced concrete", "reinforced cement concrete", "structural concrete", "concrete works", "concrete work"], specialties: ["RCC & concrete work"], synonyms: ["rcc contractor", "concrete contractor", "concrete contractors", "structural concrete contractor", "rcc work"] },
  { slug: "masonry-contractors", title: "Masonry Contractors", category: "Civil Construction", about: "brick, block and stone masonry with plastering", specializing: "brickwork, blockwork, stone masonry and plastering", concepts: ["masonry"], phrases: ["masonry", "brickwork", "blockwork", "block work", "plastering"], specialties: ["Brickwork & masonry", "Plastering"], synonyms: ["masonry contractor", "brick work contractor", "mason contractor"] },
  { slug: "building-contractors", title: "Building Contractors", category: "General Contractors", about: "building construction: residential, commercial, institutional and industrial buildings", specializing: "residential, commercial and institutional buildings", exact: ["buildings", "building", "building construction", "building works", "housing", "residential", "residential construction", "commercial", "commercial construction", "hospitals", "hotels", "institutional buildings"], synonyms: ["building contractor", "building construction company", "building construction", "construction company", "builders"] },
  { slug: "turnkey-construction-contractors", title: "Turnkey Construction Contractors", category: "General Contractors", about: "turnkey construction, where one company designs, builds and hands over a ready project", specializing: "turnkey projects, design and build and complete project delivery", exact: ["turnkey", "turnkey contractor", "turnkey construction", "turnkey projects", "design build", "design and build", "design and build contractor"], phrases: ["turnkey"], synonyms: ["turnkey contractor", "turnkey construction", "turnkey construction company", "turnkey projects"] },
  // ---- Interior Construction
  { slug: "interior-fit-out-contractors", title: "Interior Fit-Out Contractors", category: "Interior Construction", about: "interior fit-out of offices, retail spaces and commercial premises, from partitions and ceilings to furniture and services", specializing: "office fit-outs, retail interiors, partitions and ceilings", exact: ["fit out", "fit outs", "fitout", "fitouts", "fit out works", "interior fit out", "interior fit outs", "corporate fit outs", "corporate fit out", "office fit out"], phrases: ["fit out", "fit outs", "fitout", "fitouts"], specialties: ["Interior fit-out"], synonyms: ["fitout", "fit out", "fit-out", "fitouts", "interior fit out", "interior fitout", "interior fit out contractor", "fit out contractor", "fitout contractor"] },
  { slug: "interior-finishing-contractors", title: "Interior Finishing Contractors", category: "Interior Construction", about: "interior finishing: the final layers of a building such as paint, ceilings, flooring, joinery and fixtures", specializing: "paint, ceilings, flooring, joinery and final finishes", exact: ["interior finishing", "interior finishing works", "interior and finishing works", "finishing", "finishing works", "finishing contractor", "finishes"], phrases: ["interior finishing", "finishing works"], synonyms: ["interior finishing", "finishing contractor", "finishing contractors", "interior finishing contractor", "finishing works"] },
  { slug: "interior-design-contractors", title: "Interior Design and Execution Contractors", category: "Interior Construction", about: "interior design and execution for homes, offices, shops and hospitality", specializing: "residential, office, retail and hospitality interiors", concepts: ["interior"], phrases: ["interior design", "interiors", "interior works"], specialties: ["Interior design"], exact: ["interior", "hotel interiors"], synonyms: ["interior contractor", "interior designer", "interior design company", "interior decorator", "interiors"] },
  { slug: "commercial-interior-contractors", title: "Commercial Interior Contractors", category: "Interior Construction", about: "interiors for offices, retail, banks, clinics and other commercial premises", specializing: "offices, retail, banks, clinics and showrooms", exact: ["commercial interiors", "commercial interior", "office interiors", "retail interiors", "showroom interiors"], phrases: ["commercial interiors", "office interiors", "retail interiors"], synonyms: ["commercial interiors", "commercial interior contractor", "office interior contractor"] },
  { slug: "turnkey-interior-contractors", title: "Turnkey Interior Contractors", category: "Interior Construction", about: "turnkey interiors, where one company handles design, materials, execution and handover", specializing: "design, execution and handover of complete interiors", exact: ["turnkey interiors", "turnkey interior", "turnkey interior works"], phrases: ["turnkey interior", "turnkey interiors"], synonyms: ["turnkey interior", "turnkey interiors", "turnkey interior contractor"] },
  // ---- Electrical
  { slug: "electrical-contractors", title: "Electrical Contractors", category: "Electrical", about: "electrical installation: wiring, panels, cabling, lighting, earthing and power distribution", specializing: "electrical installation, wiring, panels and power distribution", concepts: ["electrical"], phrases: ["electrical", "electrical works", "electrical installation"], specialties: ["Electrical"], synonyms: ["electrical contractor", "electrician contractor", "electrical works", "electrical installation", "electrical company"] },
  { slug: "ht-lt-electrical-contractors", title: "HT and LT Electrical Contractors", category: "Electrical", about: "high-tension and low-tension electrical work: HT/LT panels, transformers and distribution", specializing: "HT and LT panels, transformers and power distribution", exact: ["ht lt electrical", "ht electrical", "lt electrical", "ht lt electrical works", "ht lt", "ht works", "lt works", "ht and lt electrical", "hv electrical", "high tension"], phrases: ["ht lt", "ht and lt", "high tension"], synonyms: ["ht lt contractor", "ht lt electrical contractor", "ht contractor", "lt contractor", "high tension electrical contractor"] },
  { slug: "cabling-contractors", title: "Cabling Contractors", category: "Electrical", about: "power and data cabling: cable laying, trays, termination and testing", specializing: "power cabling, cable laying, trays and termination", exact: ["cabling", "cable laying", "cable works", "cable tray", "power cabling", "structured cabling", "data cabling"], phrases: ["cabling", "cable laying", "structured cabling"], synonyms: ["cabling contractor", "cable laying contractor", "structured cabling contractor"] },
  { slug: "substation-contractors", title: "Substation Contractors", category: "Electrical", about: "electrical substations: transformers, switchyards, panels and their civil and erection work", specializing: "substations, switchyards, transformers and transmission", exact: ["substation", "substations", "sub station", "switchyard", "transmission", "transmission line", "transmission lines", "power transmission", "power", "power infrastructure"], phrases: ["substation", "sub station", "switchyard", "transmission line"], synonyms: ["substation contractor", "sub station contractor", "switchyard contractor", "transmission line contractor"] },
  // ---- Mechanical
  { slug: "hvac-contractors", title: "HVAC Contractors", category: "Mechanical", about: "heating, ventilation and air conditioning: ducting, chillers, VRF and ventilation systems", specializing: "air conditioning, ducting, chillers and ventilation", concepts: ["hvac"], phrases: ["hvac", "air conditioning", "ventilation", "ducting"], specialties: ["HVAC"], synonyms: ["hvac contractor", "air conditioning contractor", "ac contractor", "ventilation contractor", "ac works", "ducting contractor"] },
  { slug: "mep-contractors", title: "MEP Contractors", category: "Mechanical", about: "mechanical, electrical and plumbing services that make a building work: power, water, drainage, air conditioning and fire safety", specializing: "mechanical, electrical, plumbing and fire services", concepts: ["mep"], phrases: ["mep"], specialties: ["MEP"], synonyms: ["mep contractor", "mep services", "mep works", "mep company", "mechanical electrical plumbing contractor", "mechanical electrical and plumbing"] },
  { slug: "industrial-mechanical-contractors", title: "Industrial Mechanical Contractors", category: "Mechanical", about: "industrial mechanical work: piping, equipment erection, tanks and plant mechanical installation", specializing: "piping, equipment erection, tanks and plant installation", exact: ["industrial mechanical", "mechanical works", "mechanical", "mechanical erection", "piping", "industrial piping", "equipment erection", "plant erection"], phrases: ["industrial mechanical", "mechanical works", "mechanical erection", "industrial piping"], synonyms: ["industrial mechanical contractor", "mechanical contractor", "mechanical erection contractor", "piping contractor"] },
  { slug: "elevator-contractors", title: "Elevator and Escalator Contractors", category: "Mechanical", about: "elevators, escalators and their installation and maintenance", specializing: "elevators, escalators and lift maintenance", concepts: ["elevator"], specialties: ["Elevators & escalators"], phrases: ["elevator", "elevators", "escalator", "escalators"], synonyms: ["elevator contractor", "lift contractor", "escalator contractor", "lift installation"] },
  // ---- Plumbing
  { slug: "plumbing-contractors", title: "Plumbing Contractors", category: "Plumbing", about: "water supply, drainage, sanitary fittings and pumping", specializing: "water supply, drainage and sanitary fittings", concepts: ["plumbing"], phrases: ["plumbing", "plumbing works", "sanitary works", "ph works"], specialties: ["Plumbing"], synonyms: ["plumbing contractor", "plumber contractor", "plumbing works", "plumbing company", "sanitary contractor"] },
  { slug: "water-supply-contractors", title: "Water Supply Contractors", category: "Plumbing", about: "water supply systems: tanks, pumps, distribution lines and treatment", specializing: "water supply schemes, pipelines, tanks and pumps", exact: ["water supply", "water supply scheme", "water supply works", "water", "pipeline", "pipelines", "pipe laying", "water pipeline", "pipe line", "hdpe pipe", "di pipe", "water treatment", "wtp"], phrases: ["water supply", "pipe laying", "water pipeline"], specialties: ["Borewell & pumps"], synonyms: ["water supply contractor", "water supply works", "pipeline contractor", "pipe laying contractor", "water pipeline contractor"] },
  { slug: "drainage-and-sanitation-contractors", title: "Drainage and Sanitation Contractors", category: "Plumbing", about: "drainage, sewerage, storm water and sanitation work, with sewage and effluent treatment plants", specializing: "drainage, sewerage, storm water and sewage treatment", exact: ["drainage", "sanitation", "sewerage", "sewer", "sewage", "storm water drain", "storm water drainage", "wastewater", "waste water", "stp", "etp", "sewage treatment", "sewage treatment plant stp", "effluent treatment", "water and wastewater"], phrases: ["drainage", "sanitation", "sewerage", "sewage", "wastewater", "storm water"], synonyms: ["drainage contractor", "sanitation contractor", "sewerage contractor", "sewage treatment plant contractor", "stp contractor", "wastewater contractor"] },
  // ---- Fire Protection
  { slug: "fire-fighting-contractors", title: "Fire Fighting Contractors", category: "Fire Protection", about: "fire detection, alarm, sprinkler, hydrant and fire-fighting pump installation", specializing: "fire fighting systems, hydrants, pumps and sprinklers", concepts: ["fire fighting"], phrases: ["fire fighting", "firefighting", "fire protection", "fire safety"], specialties: ["Fire fighting"], synonyms: ["fire fighting contractor", "firefighting contractor", "fire protection contractor", "fire safety contractor", "fire protection"] },
  { slug: "fire-alarm-contractors", title: "Fire Alarm Contractors", category: "Fire Protection", about: "fire alarm and detection systems: panels, detectors, public address and their testing", specializing: "fire alarm panels, detectors and voice evacuation", exact: ["fire alarm", "fire alarm system", "fire detection", "fire detection and alarm", "smoke detection"], phrases: ["fire alarm", "fire detection", "smoke detection"], synonyms: ["fire alarm contractor", "fire detection contractor", "fire alarm installation"] },
  { slug: "sprinkler-installation-contractors", title: "Sprinkler Installation Contractors", category: "Fire Protection", about: "automatic sprinkler systems: piping, heads, pumps and testing", specializing: "sprinkler piping, heads, pumps and hydrants", exact: ["sprinkler", "sprinklers", "sprinkler system", "sprinkler installation", "hydrant system"], phrases: ["sprinkler"], synonyms: ["sprinkler contractor", "sprinkler installation", "sprinkler system contractor"] },
  // ---- Structural Steel
  { slug: "structural-steel-contractors", title: "Structural Steel Contractors", category: "Structural Steel", about: "structural steel and reinforcement work: fabrication, erection and structural repairs", specializing: "steel fabrication, erection and structural steel", concepts: ["structural steel"], phrases: ["structural steel", "steel structure", "steel structures", "steel erection"], specialties: ["Structural & steel"], synonyms: ["structural steel contractor", "steel structure contractor", "steel contractor", "steel erection contractor"] },
  { slug: "steel-fabrication-contractors", title: "Steel Fabrication Contractors", category: "Structural Steel", about: "metal fabrication, welding and custom steel work", specializing: "fabrication, welding and custom steel work", exact: ["fabrication", "steel fabrication", "metal fabrication", "welding", "fabrication and welding"], phrases: ["steel fabrication", "metal fabrication", "fabrication"], specialties: ["Fabrication & welding"], synonyms: ["fabrication contractor", "steel fabrication", "welding contractor", "metal fabrication contractor"] },
  { slug: "peb-contractors", title: "PEB Contractors", category: "Structural Steel", about: "pre-engineered steel buildings for factories, warehouses and sheds", specializing: "pre-engineered buildings, warehouses and factory sheds", concepts: ["pre engineered buildings"], phrases: ["peb", "pre engineered building", "pre engineered buildings", "pre fabricated building", "metal building"], specialties: ["Pre-engineered buildings (PEB)"], synonyms: ["peb contractor", "peb", "pre engineered building", "pre engineered building contractor", "pre engineered buildings", "pre engineered building company"] },
  // ---- Infrastructure
  { slug: "infrastructure-contractors", title: "Infrastructure Contractors", category: "Infrastructure", about: "infrastructure construction: roads, bridges, water, rail and urban works", specializing: "roads, bridges, water and urban infrastructure", exact: ["infrastructure", "civil infrastructure", "heavy civil infrastructure", "urban infrastructure", "heavy civil", "infrastructure projects"], phrases: ["infrastructure"], synonyms: ["infrastructure contractor", "infrastructure company", "infra contractor", "infra company"] },
  { slug: "road-contractors", title: "Road Contractors", category: "Infrastructure", about: "road construction: earthwork, sub-base, bituminous and concrete pavements", specializing: "roads, pavements, bituminous work and paving", concepts: ["road"], phrases: ["roads", "road construction", "road works", "roads and highways", "asphalt", "bituminous", "paving"], synonyms: ["road contractor", "road construction company", "road construction", "road works contractor", "paving contractor", "asphalt contractor"] },
  { slug: "highway-contractors", title: "Highway Contractors", category: "Infrastructure", about: "highway construction, widening and operation and maintenance", specializing: "highways, expressways, widening and highway maintenance", exact: ["highway", "highways", "highway construction", "roads and highways", "expressway", "expressways", "highway o and m", "highway om", "national highways"], phrases: ["highway", "highways", "expressway"], synonyms: ["highway contractor", "highway construction company", "highway construction", "expressway contractor"] },
  { slug: "bridge-contractors", title: "Bridge Contractors", category: "Infrastructure", about: "bridges, flyovers, viaducts and culverts", specializing: "bridges, flyovers, viaducts and culverts", concepts: ["bridge"], phrases: ["bridge", "bridges", "flyover", "flyovers", "viaduct", "culvert"], synonyms: ["bridge contractor", "bridge construction company", "flyover contractor", "bridge construction"] },
  { slug: "metro-contractors", title: "Metro Construction Contractors", category: "Infrastructure", about: "metro rail construction: viaducts, stations, tunnels and systems", specializing: "metro viaducts, stations and underground works", exact: ["metro", "metro rail", "metro construction", "metro works", "metro projects", "urban transit"], phrases: ["metro"], synonyms: ["metro contractor", "metro construction", "metro rail contractor", "metro construction company"] },
  { slug: "railway-contractors", title: "Railway Contractors", category: "Infrastructure", about: "railway construction: track, earthwork, bridges, stations and signalling", specializing: "railway track, bridges, stations and electrification", concepts: ["railway"], phrases: ["railway", "railways", "railway works", "rail works"], synonyms: ["railway contractor", "railway construction company", "railway construction", "rail contractor"] },
  { slug: "tunnel-contractors", title: "Tunnel Contractors", category: "Infrastructure", about: "tunnelling and underground works", specializing: "tunnels, underground works and shafts", concepts: ["tunnel"], phrases: ["tunnel", "tunnels", "tunnelling", "tunneling"], synonyms: ["tunnel contractor", "tunnelling contractor", "tunnel construction", "underground works contractor"] },
  { slug: "irrigation-contractors", title: "Irrigation and Dam Contractors", category: "Infrastructure", about: "irrigation canals, dams, barrages and water resources works", specializing: "canals, dams, barrages and irrigation schemes", concepts: ["irrigation"], phrases: ["irrigation", "dam", "dams", "canal", "canals", "barrage", "hydro power"], synonyms: ["irrigation contractor", "dam contractor", "canal contractor", "hydro power contractor"] },
  { slug: "airport-contractors", title: "Airport Construction Contractors", category: "Infrastructure", about: "airport construction: runways, terminals, hangars and airside works", specializing: "runways, terminals, hangars and airside works", exact: ["airport", "airports", "hangars and runways", "runway", "runways", "airport construction", "hangar", "hangars"], phrases: ["airport", "airports", "runway", "runways"], synonyms: ["airport contractor", "runway contractor", "airport construction company"] },
  // ---- Foundation
  { slug: "piling-contractors", title: "Piling Contractors", category: "Foundation", about: "piling, deep foundations, shoring and ground improvement", specializing: "bored piles, driven piles, shoring and ground improvement", concepts: ["foundation"], phrases: ["piling", "pile foundation", "bored piles", "deep foundation", "ground improvement", "foundation"], specialties: ["Piling & foundation"], synonyms: ["piling contractor", "pile foundation contractor", "foundation contractor", "foundation contractors", "piling company"] },
  { slug: "excavation-contractors", title: "Excavation Contractors", category: "Foundation", about: "excavation, shoring and earth-moving for foundations and basements", specializing: "excavation, trenching and basement digging", exact: ["excavation", "excavation works", "trenching", "basement excavation", "digging", "earth moving", "earthmoving"], phrases: ["excavation", "earth moving", "earthmoving"], synonyms: ["excavation contractor", "excavator contractor", "earth moving contractor"] },
  { slug: "earthwork-contractors", title: "Earthwork Contractors", category: "Foundation", about: "earthwork: cutting, filling, grading and compaction for sites, roads and embankments", specializing: "cutting, filling, grading and embankments", concepts: ["earthwork"], phrases: ["earthwork", "earthworks", "earth work", "grading"], synonyms: ["earthwork contractor", "earth work contractor", "earthworks contractor", "grading contractor"] },
  // ---- Finishes
  { slug: "painting-contractors", title: "Painting Contractors", category: "Finishes", about: "interior and exterior painting, textured finishes, polishing and protective coatings", specializing: "interior and exterior painting, texture and coatings", concepts: ["painting"], phrases: ["painting", "paint", "painting and coating", "painting works"], specialties: ["Painting", "Wall texture & stencil"], synonyms: ["painting contractor", "painter contractor", "paint contractor", "painting works", "painting company"] },
  { slug: "flooring-contractors", title: "Flooring Contractors", category: "Finishes", about: "floor finishes: tiles, stone, wood, vinyl, epoxy, polished concrete and industrial flooring", specializing: "tile, stone, wooden, vinyl, epoxy and industrial flooring", concepts: ["flooring"], phrases: ["flooring", "floors", "floor finishes", "industrial flooring"], specialties: ["Flooring", "Epoxy flooring", "Wooden flooring", "Vinyl & carpet flooring"], synonyms: ["flooring contractor", "floor contractor", "flooring company", "flooring works", "industrial flooring contractor", "epoxy flooring contractor"] },
  { slug: "tiling-contractors", title: "Tiling Contractors", category: "Finishes", about: "tile and stone laying for floors, walls, bathrooms and facades", specializing: "floor and wall tiles, marble and granite laying", exact: ["tiling", "tile work", "tiles", "tile", "vitrified tiles", "tile laying", "marble", "granite", "stone flooring", "stone work"], phrases: ["tiling", "tile work", "tile laying", "marble work", "granite work"], specialties: ["Tiling", "Stone & marble work"], synonyms: ["tiling contractor", "tile contractor", "tile laying contractor", "marble contractor", "granite contractor"] },
  { slug: "false-ceiling-contractors", title: "False Ceiling Contractors", category: "Finishes", about: "false ceilings in gypsum, grid, metal and PVC, with lighting and services built in", specializing: "gypsum, grid and metal false ceilings", concepts: ["false ceiling"], phrases: ["false ceiling", "false ceilings", "gypsum ceiling", "grid ceiling", "ceiling works"], specialties: ["False ceiling", "Gypsum & POP work"], synonyms: ["false ceiling contractor", "ceiling contractor", "gypsum ceiling contractor", "pop contractor", "pop work"] },
  { slug: "drywall-contractors", title: "Drywall and Partition Contractors", category: "Finishes", about: "drywall, gypsum partitions and light-gauge framing", specializing: "drywall, gypsum board partitions and framing", exact: ["drywall", "dry wall", "gypsum board", "gypsum partition", "partition", "partitions", "drywall partitions", "gypsum partitions", "light gauge framing"], phrases: ["drywall", "dry wall", "gypsum partition", "gypsum board"], synonyms: ["drywall contractor", "dry wall contractor", "partition contractor", "gypsum partition contractor"] },
  { slug: "carpentry-and-woodwork-contractors", title: "Carpentry and Woodwork Contractors", category: "Finishes", about: "carpentry, wardrobes, panelling, furniture and wood finishes", specializing: "carpentry, joinery, panelling and furniture", exact: ["carpentry", "woodwork", "wood work", "joinery", "furniture", "modular furniture", "carpentry and woodwork"], phrases: ["carpentry", "woodwork", "joinery"], specialties: ["Carpentry & woodwork", "Furniture & furnishing"], synonyms: ["carpentry contractor", "carpenter contractor", "woodwork contractor", "joinery contractor", "furniture contractor"] },
  // ---- Roofing
  { slug: "roofing-contractors", title: "Roofing Contractors", category: "Roofing", about: "roofing sheets, metal roofing, skylights and roof repair", specializing: "metal roofing, sheeting, skylights and roof repair", concepts: ["roofing"], phrases: ["roofing", "roof sheeting", "metal roofing", "roof cladding"], specialties: ["Roofing & cladding"], synonyms: ["roofing contractor", "roof contractor", "roofing company", "roof sheeting contractor", "metal roofing contractor"] },
  { slug: "cladding-contractors", title: "Cladding and Facade Contractors", category: "Roofing", about: "wall cladding, facades, curtain walls and structural glazing", specializing: "facades, curtain walls, ACP cladding and glazing", concepts: ["glazing"], phrases: ["cladding", "facade", "facades", "curtain wall", "structural glazing", "acp"], specialties: ["Façade & glazing", "Glass & aluminium work"], synonyms: ["cladding contractor", "facade contractor", "facade works", "curtain wall contractor", "glazing contractor", "acp cladding contractor"] },
  { slug: "waterproofing-contractors", title: "Waterproofing Contractors", category: "Roofing", about: "waterproofing of terraces, basements, bathrooms, tanks and external walls, and leakage repair", specializing: "terrace, basement and bathroom waterproofing and leakage repair", concepts: ["waterproofing"], phrases: ["waterproofing", "water proofing", "damp proofing", "leakage repair"], specialties: ["Waterproofing", "Insulation"], synonyms: ["waterproofing contractor", "water proofing contractor", "waterproofing company", "leakage repair contractor", "terrace waterproofing"] },
  // ---- Industrial
  { slug: "industrial-construction-contractors", title: "Industrial Construction Contractors", category: "Industrial", about: "industrial construction: factories, warehouses, process plants and utilities", specializing: "factories, warehouses, process plants and utilities", exact: ["industrial", "industrial construction", "industrial buildings", "industrial works", "industrial projects", "factory construction", "warehouse construction", "warehouses", "factories", "cold storage"], phrases: ["industrial construction", "industrial buildings", "factory construction", "warehouse construction"], synonyms: ["industrial construction", "industrial contractor", "industrial construction company", "factory construction contractor", "warehouse contractor", "industrial contractors"] },
  { slug: "plant-installation-contractors", title: "Plant Installation Contractors", category: "Industrial", about: "plant installation: equipment erection, piping, electrical and commissioning of industrial plants", specializing: "equipment erection, piping and plant commissioning", exact: ["plant installation", "plant erection", "plant commissioning", "plant works", "equipment installation", "machinery installation", "erection and commissioning", "erection commissioning", "heavy lift", "crane rental"], phrases: ["plant installation", "equipment installation", "machinery installation", "erection and commissioning"], synonyms: ["plant installation contractor", "equipment installation contractor", "erection and commissioning contractor", "machinery installation contractor"] },
  // ---- Renewable Energy
  { slug: "solar-contractors", title: "Solar Contractors", category: "Renewable Energy", about: "rooftop and ground-mounted solar power plants and their electrical work", specializing: "rooftop and ground-mounted solar power plants", concepts: ["solar"], phrases: ["solar", "solar power", "solar plant", "solar epc", "photovoltaic", "rooftop solar"], specialties: ["Solar installation"], synonyms: ["solar contractor", "solar epc company", "solar installer", "solar installation", "solar power plant contractor", "rooftop solar contractor"] },
  { slug: "wind-energy-contractors", title: "Wind Energy Contractors", category: "Renewable Energy", about: "wind power projects: foundations, roads, erection and electrical evacuation", specializing: "wind turbine foundations, erection and evacuation", exact: ["wind", "wind energy", "wind power", "wind farm", "wind turbine", "wind turbines", "wind projects"], phrases: ["wind energy", "wind power", "wind farm", "wind turbine"], synonyms: ["wind energy contractor", "wind power contractor", "wind farm contractor", "wind turbine contractor"] },
  // ---- Suppliers (materials), found by what they supply
  { slug: "cement-suppliers", title: "Cement Suppliers", category: "Suppliers", about: "cement and ready-mix concrete supply", specializing: "cement, ready-mix concrete and concrete products", exact: ["cement", "cement supply", "ready mix concrete", "rmc", "concrete admixtures", "construction chemicals"], phrases: ["cement", "ready mix concrete", "admixtures", "construction chemicals"], synonyms: ["cement supplier", "cement dealer", "rmc supplier", "ready mix concrete supplier", "construction chemicals supplier"] },
  { slug: "steel-suppliers", title: "Steel Suppliers", category: "Suppliers", about: "steel, TMT bars and structural sections supply", specializing: "TMT bars, structural steel sections and steel products", exact: ["steel supply", "tmt", "tmt bars", "steel and tmt bars", "steel suppliers", "gi products supplier", "gi products", "rebar", "reinforcement steel"], phrases: ["tmt", "steel and tmt bars", "rebar"], synonyms: ["steel supplier", "tmt supplier", "tmt bars supplier", "steel dealer", "rebar supplier"] },
  { slug: "construction-material-suppliers", title: "Construction Material Suppliers", category: "Suppliers", about: "construction materials supply: aggregates, bricks, blocks, tiles, sanitaryware, pipes and more", specializing: "aggregates, bricks, blocks, pipes and building materials", exact: ["building materials supply", "building materials", "construction materials", "construction material supply", "aggregates", "sand", "bricks", "blocks", "building material supplier"], phrases: ["building materials", "construction materials", "aggregates"], synonyms: ["construction material supplier", "building material supplier", "building materials supplier", "construction materials supplier", "material supplier"] },
  { slug: "equipment-suppliers", title: "Construction Equipment Suppliers", category: "Suppliers", about: "construction equipment sale and rental: cranes, concrete machinery, earthmovers and tools", specializing: "cranes, concrete machinery, earthmovers and tools", exact: ["equipment", "construction equipment", "equipment rental", "equipment hire", "crane", "cranes", "crane hire", "machinery", "construction machinery", "earthmoving equipment", "scaffolding rental"], phrases: ["construction equipment", "equipment rental", "equipment hire", "crane hire", "construction machinery"], synonyms: ["equipment supplier", "equipment rental", "construction equipment supplier", "crane hire", "machinery supplier", "equipment hire"] },
  // ---- other trades of the earlier pages that are not in the groups above
  { slug: "scaffolding-and-formwork-contractors", title: "Scaffolding and Formwork Contractors", category: "Civil Construction", about: "scaffolding, shuttering and formwork for slabs, columns, walls and tunnels", specializing: "scaffolding, shuttering and formwork", concepts: ["scaffolding"], phrases: ["scaffolding", "formwork", "shuttering"], specialties: ["Scaffolding", "Formwork"], synonyms: ["scaffolding contractor", "formwork contractor", "shuttering contractor", "scaffolding supplier"] },
  { slug: "demolition-contractors", title: "Demolition Contractors", category: "Civil Construction", about: "demolition, dismantling and debris removal", specializing: "demolition, dismantling and site clearance", concepts: ["demolition"], phrases: ["demolition", "dismantling", "site clearance"], specialties: ["Demolition"], synonyms: ["demolition contractor", "dismantling contractor", "demolition company"] },
  { slug: "landscaping-contractors", title: "Landscaping Contractors", category: "Specialty Trades", about: "landscape design, hardscape, gardens, irrigation and turf", specializing: "landscape design, gardens, hardscape and turf", concepts: ["landscaping"], phrases: ["landscaping", "landscape", "horticulture"], specialties: ["Landscaping", "Terrace garden"], synonyms: ["landscaping contractor", "landscape contractor", "landscape designer", "garden contractor"] },
  { slug: "project-management-consultants", title: "Project Management Consultants", category: "Business types", about: "project management consultancy: planning, supervision, cost and quality control of construction projects", specializing: "project management, supervision and quality control", concepts: ["pmc"], phrases: ["pmc", "project management", "construction management", "project management consultancy"], synonyms: ["pmc", "pmc company", "project management consultant", "project management consultancy", "construction management company"] },
];

const typeFacets = (): Facet[] =>
  CONTRACTOR_CATEGORIES.filter((c) => c.filter.type).map((c) => ({
    slug: c.slug,
    kind: "type" as const,
    title: c.title,
    noun: nounOf(c.title),
    category: "Business types",
    about: c.description.replace(/^[^:]*: /, "").replace(/^[A-Z]/, (m) => m.toLowerCase()),
    specializing: "",
    exact: [],
    phrases: [],
    types: [(c.filter.type as string).toLowerCase()],
    synonyms: [normTerm(c.title), ...(c.slug === "epc-contractors" ? ["epc", "epc company", "epc companies", "epc contractor"] : []), ...(c.slug === "general-contractors" ? ["general contractor", "gc", "main contractor"] : []), ...(c.slug === "developers" ? ["developer", "real estate developer", "builder developer"] : []), ...(c.slug === "suppliers" ? ["supplier", "material supplier"] : []), ...(c.slug === "architects" ? ["architect", "architecture firm"] : [])].map(normTerm),
  }));

const MAIN_BY_GROUP: Record<string, string> = {
  "Flooring & tiling": "Finishes",
  "Painting & home décor": "Specialty Trades",
  "Interiors & finishes": "Interior Construction",
  "MEP & services": "Mechanical",
  "Structure & civil": "Civil Construction",
  "Waterproofing, roofing & facade": "Roofing",
  "Outdoor & site": "Specialty Trades",
  "Other trades": "Specialty Trades",
};

function build(): Facet[] {
  const used = new Set<string>(); // specialty trades already inside a facet above
  const out: Facet[] = [];
  const specTerms = (names: string[]): string[] => {
    const words: string[] = [];
    for (const n of names) {
      const p = SPECIALTY_PAGES.find((x) => x.trade === n);
      if (p) {
        used.add(p.trade);
        words.push(...p.terms);
      }
    }
    return words;
  };
  for (const d of DEFS) {
    const concept = (d.concepts ?? []).flatMap((c) => TAXONOMY.concepts[c] ?? []);
    const exact = [...new Set([...(d.exact ?? []), ...concept, ...specTerms(d.specialties ?? [])].map(normTerm).filter(Boolean))];
    const phrases = [...new Set((d.phrases ?? []).map(normTerm).filter(Boolean))];
    out.push({
      slug: d.slug,
      kind: "trade",
      title: d.title,
      noun: nounOf(d.title),
      category: d.category,
      about: d.about,
      specializing: d.specializing,
      exact,
      phrases,
      types: [],
      synonyms: [...new Set([d.title, nounOf(d.title), ...(d.synonyms ?? [])].map(normTerm))],
    });
  }
  // every other specialty trade of the earlier pages keeps a page of its own
  for (const p of SPECIALTY_PAGES) {
    if (used.has(p.trade)) continue;
    const base = p.slug.replace(/-contractors$/, "");
    const slug = `${base}-contractors`;
    if (out.some((f) => f.slug === slug)) continue;
    const title = `${p.name.replace(/\s*\(.*\)$/, "").replace(/\S+/g, (w) => (w === "&" || w === "and" || w === "of" ? w : acronym(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))} Contractors`;
    out.push({
      slug,
      kind: "trade",
      title,
      noun: nounOf(title),
      category: MAIN_BY_GROUP[p.group] ?? "Specialty Trades",
      about: p.what,
      specializing: p.what,
      exact: [...new Set(p.terms.map(normTerm).filter(Boolean))],
      phrases: [],
      types: [],
      synonyms: [...new Set([title, nounOf(title), `${p.name} contractor`, p.name].map(normTerm))],
    });
  }
  return [...out, ...typeFacets()];
}

export const FACETS: Facet[] = build();
const BY_SLUG = new Map(FACETS.map((f) => [f.slug, f]));
export const facetOf = (slug: string): Facet | undefined => BY_SLUG.get(slug);
export const FACET_SLUGS: Set<string> = new Set(FACETS.map((f) => f.slug));

/** The trade facet an earlier specialty page (/specialty-contractors/<slug>) is now part of. */
export function facetForSpecialty(slug: string): Facet | undefined {
  const p = SPECIALTY_PAGES.find((x) => x.slug === slug);
  if (!p) return undefined;
  const key = normTerm(p.trade);
  return FACETS.find((f) => f.kind === "trade" && f.exact.includes(key));
}

/** Words that can never be a city's address: the fixed parts of the directory's own paths. */
export const RESERVED_SEGMENTS: Set<string> = new Set(["page", "trade", "in", "state", "match", "browse", "states", "cities", "all", "india"]);

/** Does a trade or keyword a company wrote (normalised) belong to the trade facet? */
export function termIn(f: Facet, norm: string): boolean {
  if (!norm) return false;
  if (f.exact.includes(norm)) return true;
  const padded = ` ${norm} `;
  return f.phrases.some((p) => padded.includes(` ${p} `));
}

/** The SQL test "this directory_companies row belongs to the facet", with its values added to `params`. A trade is found by the words on the profile, a type by the stored type. */
export function facetSql(f: Facet, params: unknown[]): string {
  if (f.kind === "type") {
    params.push(f.types);
    return `LOWER(type) = ANY($${params.length}::text[])`;
  }
  params.push(f.exact);
  const ex = `$${params.length}::text[]`;
  params.push(f.phrases);
  const ph = `$${params.length}::text[]`;
  return `EXISTS (SELECT 1 FROM unnest(COALESCE(trades, '{}') || COALESCE((SELECT e.keywords FROM company_extras e WHERE e.company_key = directory_companies.key), '{}')) AS k
            WHERE ${normSql("k")} = ANY(${ex}) OR EXISTS (SELECT 1 FROM unnest(${ph}) p WHERE (' ' || ${normSql("k")} || ' ') LIKE ('% ' || p || ' %')))`;
}

/** The trade facets that a company's trades and keywords belong to (for the links on its own page). */
export function facetsOfTerms(terms: string[]): Facet[] {
  const norms = terms.map(normTerm).filter(Boolean);
  return FACETS.filter((f) => f.kind === "trade" && norms.some((t) => termIn(f, t)));
}
/** The type facet of a stored directory type ("EPC Contractor" -> epc-contractors), if it has one. */
export const facetOfType = (type: string | null | undefined): Facet | undefined => (type ? FACETS.find((f) => f.kind === "type" && f.types.includes(type.toLowerCase())) : undefined);

// ---- what people type -------------------------------------------------------------------------------------------------------------------------------------------------------------
const SYNONYM_INDEX: { phrase: string; facet: Facet }[] = FACETS.flatMap((f) => f.synonyms.map((phrase) => ({ phrase, facet: f }))).sort((a, b) => b.phrase.length - a.phrase.length);

/** The facet a typed phrase means ("fitout", "RCC contractor", "pre-engineered building"), or null. Only an exact match of the whole phrase: "interior" alone is not guessed. */
export function facetForPhrase(typed: string): Facet | null {
  const n = normTerm(typed);
  if (!n) return null;
  return SYNONYM_INDEX.find((s) => s.phrase === n)?.facet ?? null;
}

/** The trade an address from the earlier pages meant (/contractors/trade/civil, /hvac ...): the facet that lists the word as one of its own, else one that names it in a synonym. */
export function facetForOldTerm(typed: string): Facet | null {
  const n = normTerm(typed);
  if (!n) return null;
  const trades = FACETS.filter((f) => f.kind === "trade");
  return trades.find((f) => f.exact.includes(n) || f.phrases.includes(n)) ?? facetForPhrase(typed) ?? trades.find((f) => termIn(f, n)) ?? null;
}

/** Finds the longest synonym phrase inside a longer search ("fitout contractors in chennai"); returns the facet and what is left of the words. */
export function facetInQuery(typed: string): { facet: Facet; rest: string } | null {
  const n = ` ${normTerm(typed)} `;
  for (const s of SYNONYM_INDEX) {
    if (s.phrase.length >= 3 && n.includes(` ${s.phrase} `)) return { facet: s.facet, rest: n.replace(` ${s.phrase} `, " ").replace(/\s+/g, " ").trim() };
  }
  return null;
}

/** Search words that mean the same place or word as another stored spelling: the directory's city search matches any of them. */
export const WORD_ALTERNATIVES: Record<string, string[]> = {
  bangalore: ["bengaluru"], bengaluru: ["bangalore"], madras: ["chennai"], bombay: ["mumbai"], calcutta: ["kolkata"], gurgaon: ["gurugram"], gurugram: ["gurgaon"], poona: ["pune"], trivandrum: ["thiruvananthapuram"],
  cochin: ["kochi"], baroda: ["vadodara"], mysore: ["mysuru"], mangalore: ["mangaluru"], vizag: ["visakhapatnam"], trichy: ["tiruchirappalli"], allahabad: ["prayagraj"], benares: ["varanasi"], banaras: ["varanasi"],
  fitout: ["fit-out", "fit out"], fitouts: ["fit-outs", "fit outs"],
};
