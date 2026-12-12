// Landing pages for the specialty trades: /specialty-contractors/<trade> (for example /specialty-contractors/flooring) and /specialty-contractors/<trade>/<city>. They exist so a search such
// as "flooring contractor in Mumbai" or "find a vendor for waterproofing" can land on a page of that name that lists the companies. The page's text, titles and questions are made here
// from the trade; the companies come from the directory (see specialty.ts). Pure: no database.
import { SPECIALTIES } from "@/lib/data";

export interface SpecialtyPage {
  slug: string;
  trade: string; // the name as companies list it (data.ts SPECIALTIES)
  name: string; // as people say it: "Flooring"
  terms: string[]; // the trades and search keywords that count as this specialty (the directory matches any of them)
  what: string; // one sentence about the work
  group: string; // the heading it sits under on the hub page
}

const slugOf = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, " and ")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** What the work is, for the opening line of each page. */
const WHAT: Record<string, string> = {
  MEP: "mechanical, electrical and plumbing services that make a building work: power, water, drainage, air conditioning and fire safety",
  Electrical: "electrical installation: wiring, panels, cabling, lighting, earthing and power distribution",
  Plumbing: "water supply, drainage, sanitary fittings and pumping",
  HVAC: "heating, ventilation and air conditioning: ducting, chillers, VRF and ventilation systems",
  "Fire fighting": "fire detection, alarm, sprinkler, hydrant and fire-fighting pump installation",
  "Structural & steel": "structural steel and reinforcement work: fabrication, erection and structural repairs",
  "Interior design": "interior design and execution for homes, offices, shops and hospitality",
  "False ceiling": "false ceilings in gypsum, grid, metal and PVC, with lighting and services built in",
  Flooring: "floor finishes: tiles, stone, wood, vinyl, epoxy, polished concrete and industrial flooring",
  "Epoxy flooring": "epoxy and polyurethane floor coatings for factories, warehouses, parking and clean rooms",
  Tiling: "tile and stone laying for floors, walls, bathrooms and facades",
  Painting: "interior and exterior painting, textured finishes, polishing and protective coatings",
  Waterproofing: "waterproofing of terraces, basements, bathrooms, tanks and external walls, and leakage repair",
  "Carpentry & woodwork": "carpentry, wardrobes, panelling, furniture and wood finishes",
  "Modular kitchen": "modular kitchens: design, cabinets, countertops and installation",
  "Doors & windows": "doors and windows in wood, aluminium, UPVC and steel",
  "Façade & glazing": "building facades, curtain walls, structural glazing and cladding",
  "Roofing & cladding": "roofing sheets, metal cladding, skylights and roof repair",
  Insulation: "thermal and acoustic insulation for roofs, walls, ducts and cold rooms",
  Formwork: "formwork and shuttering for slabs, columns, walls and tunnels",
  "Piling & foundation": "piling, deep foundations, shoring and ground improvement",
  Landscaping: "landscape design, hardscape, gardens, irrigation and turf",
  "Solar installation": "rooftop and ground-mounted solar power plants and their electrical work",
  "Elevators & escalators": "elevators, escalators and their installation and maintenance",
  Demolition: "demolition, dismantling and debris removal",
  Scaffolding: "scaffolding and temporary access for building and industrial sites",
  "RCC & concrete work": "reinforced concrete and cast-in-place structures",
  "Brickwork & masonry": "brick, block and stone masonry",
  Plastering: "internal and external plastering and putty",
  "Modular & prefab construction": "modular, prefabricated and precast construction",
  "Pre-engineered buildings (PEB)": "pre-engineered steel buildings for factories, warehouses and sheds",
  "Interior fit-out": "interior fit-out of offices, retail spaces and commercial premises",
  "Glass & aluminium work": "glass partitions, aluminium sections, railings and glazing",
  "Road marking & signage": "road marking, signage, crash barriers and traffic safety work",
  "Borewell & pumps": "borewell drilling, pumps and water systems",
  "CCTV & security systems": "CCTV, access control, alarms and other security systems",
  "Fabrication & welding": "metal fabrication, welding and custom steel work",
  "Pest control & housekeeping": "pest control, housekeeping and facility upkeep",
  "Home décor": "home décor: styling, soft furnishings, wall décor, lighting and finishing touches for homes and offices",
  "Wallpaper & wall panels": "wallpaper, 3D wall panels, fluted and decorative wall cladding",
  "Wall texture & stencil": "textured walls, stencil work, designer finishes and decorative paint effects",
  "Curtains & blinds": "curtains, blinds, drapes and window furnishings",
  "Furniture & furnishing": "made-to-order furniture, sofas, beds and soft furnishings",
  "Lighting design": "decorative and architectural lighting design and fixtures",
  "Wooden flooring": "wooden and laminate flooring, with skirting and polishing",
  "Vinyl & carpet flooring": "vinyl, carpet, rubber and sports flooring",
  "Stone & marble work": "marble, granite and natural stone laying, polishing and restoration",
  "Gypsum & POP work": "gypsum board and plaster-of-Paris ceilings, partitions and cornices",
  "Kitchen & bath fittings": "kitchen and bathroom fittings, sanitaryware and installation",
  "Glass railing & staircase": "glass railings, staircases and balustrades in steel, glass and wood",
  "Smart home & automation": "smart home, home automation and building automation systems",
  "Swimming pool": "swimming pool construction, finishing, filtration and maintenance",
  "Terrace garden": "terrace and balcony gardens, vertical gardens and green roofs",
};

/** The heading each trade sits under on the hub page. A trade not named here is under "Other trades". */
const GROUPS: Record<string, string[]> = {
  "Flooring & tiling": ["Flooring", "Epoxy flooring", "Tiling", "Wooden flooring", "Vinyl & carpet flooring", "Stone & marble work"],
  "Painting & home décor": ["Painting", "Home décor", "Wallpaper & wall panels", "Wall texture & stencil", "Curtains & blinds", "Furniture & furnishing", "Lighting design", "Terrace garden"],
  "Interiors & finishes": ["Interior design", "Interior fit-out", "Modular kitchen", "False ceiling", "Gypsum & POP work", "Carpentry & woodwork", "Doors & windows", "Glass & aluminium work", "Glass railing & staircase", "Kitchen & bath fittings", "Plastering"],
  "MEP & services": ["MEP", "Electrical", "Plumbing", "HVAC", "Fire fighting", "Solar installation", "Elevators & escalators", "CCTV & security systems", "Smart home & automation", "Borewell & pumps"],
  "Structure & civil": ["Structural & steel", "RCC & concrete work", "Brickwork & masonry", "Formwork", "Piling & foundation", "Demolition", "Scaffolding", "Fabrication & welding", "Modular & prefab construction", "Pre-engineered buildings (PEB)"],
  "Waterproofing, roofing & facade": ["Waterproofing", "Insulation", "Roofing & cladding", "Façade & glazing"],
  "Outdoor & site": ["Landscaping", "Swimming pool", "Road marking & signage", "Pest control & housekeeping"],
};
export const GROUP_ORDER = [...Object.keys(GROUPS), "Other trades"];
const groupOf = (trade: string): string => Object.entries(GROUPS).find(([, list]) => list.includes(trade))?.[0] ?? "Other trades";

/** More words people use for the same work, so a company that lists any of them is found. */
const ALSO: Record<string, string[]> = {
  Flooring: ["Epoxy flooring", "Tiling", "Tiles & flooring", "Floor", "Floors", "Wooden flooring", "Vinyl & carpet flooring", "Flooring contractor"],
  "Home décor": ["Home decor", "Home decoration", "Decor", "Décor", "Interior decor"],
  "Wallpaper & wall panels": ["Wallpaper", "Wall panels"],
  "Curtains & blinds": ["Curtains", "Blinds"],
  "Furniture & furnishing": ["Furniture", "Furnishing"],
  "Stone & marble work": ["Marble", "Granite", "Stone work"],
  "Gypsum & POP work": ["Gypsum", "POP"],
  "Swimming pool": ["Swimming pools", "Pool"],
  "Epoxy flooring": ["Epoxy", "Industrial flooring"],
  Waterproofing: ["Waterproofing materials", "Water proofing", "Leakage repair"],
  Painting: ["Paint", "Paints & coatings", "Painting contractor", "Wall painting", "Texture painting"],
  Electrical: ["Electrical items"],
  Plumbing: ["Plumbing & sanitary"],
  "Interior design": ["Interior", "Interiors", "Interior fit-out"],
  "Façade & glazing": ["Facade", "Glass & aluminium"],
  "Structural & steel": ["Structural", "Steel & TMT bars"],
};

export const SPECIALTY_PAGES: SpecialtyPage[] = SPECIALTIES.map((trade) => ({
  slug: slugOf(trade),
  trade,
  name: trade.replace(/\s*\(.*\)$/, ""),
  terms: [...new Set([trade, ...(ALSO[trade] ?? [])])],
  what: WHAT[trade] ?? `${trade.toLowerCase()} work`,
  group: groupOf(trade),
}));

/** The trade as written inside a sentence: lower case, except an acronym (MEP, HVAC, PEB, CCTV) which stays as it is. */
export const phrase = (p: SpecialtyPage): string => (/[A-Z]{2,}/.test(p.name) ? p.name : p.name.toLowerCase());

export const specialtyOf = (slug: string): SpecialtyPage | undefined => SPECIALTY_PAGES.find((p) => p.slug === slug);

/** The trade as a heading: each word starts with a capital, "&" and small words stay as they are ("Fire fighting" -> "Fire Fighting", "Façade & glazing" -> "Façade & Glazing"). */
const headline = (s: string): string => s.replace(/\S+/g, (w) => (w === "&" || w === "and" || w === "of" ? w : /^[A-Z]{2,}/.test(w) || /^\(/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)));

/** "Flooring" -> "Flooring Contractors"; "Home décor" -> "Home Décor Contractors". */
export const contractorsOf = (p: SpecialtyPage): string => `${headline(p.name)} Contractors`;

export const specialtyPath = (p: SpecialtyPage, citySlug?: string): string => `/specialty-contractors/${p.slug}${citySlug ? `/${citySlug}` : ""}`;

export const citySlugOf = (city: string): string => slugOf(city);

/** The page's title (kept near 60 characters), description and heading, for the whole country or for one city. */
export function specialtyText(p: SpecialtyPage, city?: string) {
  const where = city ?? "India";
  return {
    title: city ? `${contractorsOf(p)} in ${city} | ${p.name} Vendors | Bidcore` : `${contractorsOf(p)} & Vendors in India | Bidcore`,
    heading: city ? `${contractorsOf(p)} in ${city}` : `Find ${contractorsOf(p)} and Vendors in India`,
    description: `Find ${phrase(p)} contractors and vendors in ${where}. Compare companies on Bidcore, open their profiles, see their projects and credentials, and ask for a quotation.`,
    intro: `${p.name} is ${p.what}. These are the ${phrase(p)} contractors and vendors listed on Bidcore in ${where}. Open a company to see its work, location and credentials, then enquire or invite it to quote on your tender.`,
  };
}

export function specialtyFaqs(p: SpecialtyPage, city?: string): { q: string; a: string }[] {
  const where = city ? `in ${city}` : "in India";
  const n = phrase(p);
  return [
    {
      q: `How do I find a ${n} contractor ${where}?`,
      a: `Search the Bidcore directory by trade and place, or start from this page. Open each company's profile to see where it works, the projects it lists and its business details, and enquire with the ones that fit your work.`,
    },
    {
      q: `How do I choose a ${n} vendor?`,
      a: `Ask several companies for a quotation on the same drawings and quantities, and compare them. Check the projects each company has done, how long it has been in business, and whether it has the Bidcore Verified badge. Price is only one part of the choice.`,
    },
    {
      q: `What does the Verified badge on a ${n} company mean?`,
      a: `Bidcore checked the company's details before giving the badge. A company without it is not necessarily a poor choice; it has simply not been checked yet.`,
    },
    {
      q: `Is it free to list my ${n} company on Bidcore?`,
      a: `Yes. Adding your company to the Bidcore directory is free, and builders and contractors searching for ${n} work can then find and enquire with you.`,
    },
  ];
}
