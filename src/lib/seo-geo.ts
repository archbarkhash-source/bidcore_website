// Places for the directory's search-engine pages: the 28 states and 8 union territories, and the cities, with the other names people write for them (Bangalore = Bengaluru). The directory's
// own city and state fields are free text ("Chennai, Tamil Nadu", "delhi", state "Delhi NCR"), so every company is mapped to one state and one city here before it is counted. Pure.
import { CITIES, STATES } from "@/lib/data";
import { FACET_SLUGS, RESERVED_SEGMENTS } from "@/lib/seo-facets";

export interface StateDef { slug: string; name: string; ut: boolean; aliases: string[] }

const S = (name: string, ut = false, ...aliases: string[]): StateDef => ({ slug: slugify(name), name, ut, aliases });

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, " and ")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
/** A name compared loosely: lower case, "&" as "and", no punctuation. */
export const looseName = (s: string): string => slugify(s).replace(/-/g, " ");

export const STATE_DEFS: StateDef[] = [
  S("Andhra Pradesh"), S("Arunachal Pradesh"), S("Assam"), S("Bihar"), S("Chhattisgarh"), S("Goa"), S("Gujarat"), S("Haryana"), S("Himachal Pradesh"), S("Jharkhand"), S("Karnataka"), S("Kerala"),
  S("Madhya Pradesh"), S("Maharashtra"), S("Manipur"), S("Meghalaya"), S("Mizoram"), S("Nagaland"), S("Odisha", false, "Orissa"), S("Punjab"), S("Rajasthan"), S("Sikkim"), S("Tamil Nadu", false, "Tamilnadu"),
  S("Telangana"), S("Tripura"), S("Uttar Pradesh", false, "UP"), S("Uttarakhand", false, "Uttaranchal"), S("West Bengal", false, "Bengal"),
  S("Andaman and Nicobar Islands", true, "Andaman & Nicobar", "Andaman"), S("Chandigarh", true), S("Dadra and Nagar Haveli and Daman and Diu", true, "Daman and Diu", "Dadra and Nagar Haveli", "Daman", "Diu"),
  S("Delhi", true, "NCT of Delhi", "National Capital Territory of Delhi", "New Delhi"), S("Jammu and Kashmir", true, "J&K", "Jammu & Kashmir"), S("Ladakh", true), S("Lakshadweep", true), S("Puducherry", true, "Pondicherry"),
];
const STATE_BY_SLUG = new Map(STATE_DEFS.map((s) => [s.slug, s]));
const STATE_LOOSE = new Map<string, StateDef>();
for (const s of STATE_DEFS) for (const n of [s.name, ...s.aliases]) STATE_LOOSE.set(looseName(n), s);
export const stateBySlug = (slug: string): StateDef | undefined => STATE_BY_SLUG.get(slug);

interface CityDef { name: string; state: string; aliases: string[] }
/** A city: name, state slug and other names. The listing of data.ts comes first, then more cities and towns that contractors work in. */
const C = (name: string, state: string, ...aliases: string[]): CityDef => ({ name, state, aliases });
const CITY_DEFS: CityDef[] = [
  C("Chennai", "tamil-nadu", "Madras"), C("Coimbatore", "tamil-nadu", "Kovai"), C("Madurai", "tamil-nadu"), C("Tiruchirappalli", "tamil-nadu", "Trichy", "Tiruchirapalli", "Tiruchi"), C("Salem", "tamil-nadu"),
  C("Tiruppur", "tamil-nadu", "Tirupur"), C("Hosur", "tamil-nadu"), C("Erode", "tamil-nadu"), C("Vellore", "tamil-nadu"), C("Tirunelveli", "tamil-nadu"), C("Thoothukudi", "tamil-nadu", "Tuticorin"),
  C("Kanchipuram", "tamil-nadu", "Kancheepuram"), C("Chengalpattu", "tamil-nadu"), C("Tiruvallur", "tamil-nadu"), C("Thanjavur", "tamil-nadu", "Tanjore"), C("Karur", "tamil-nadu"), C("Nagercoil", "tamil-nadu"),
  C("Bengaluru", "karnataka", "Bangalore", "Bengaluru Urban", "Bangalore Urban"), C("Mysuru", "karnataka", "Mysore"), C("Mangaluru", "karnataka", "Mangalore"), C("Hubballi-Dharwad", "karnataka", "Hubli", "Hubballi", "Dharwad", "Hubli Dharwad"),
  C("Belagavi", "karnataka", "Belgaum"), C("Ballari", "karnataka", "Bellary"), C("Kalaburagi", "karnataka", "Gulbarga"), C("Tumakuru", "karnataka", "Tumkur"),
  C("Mumbai", "maharashtra", "Bombay", "Greater Mumbai"), C("Navi Mumbai", "maharashtra"), C("Thane", "maharashtra"), C("Pune", "maharashtra", "Poona"), C("Pimpri-Chinchwad", "maharashtra", "Pimpri Chinchwad", "PCMC"),
  C("Nashik", "maharashtra", "Nasik"), C("Nagpur", "maharashtra"), C("Aurangabad", "maharashtra", "Chhatrapati Sambhajinagar"), C("Kolhapur", "maharashtra"), C("Solapur", "maharashtra"), C("Kalyan", "maharashtra", "Kalyan Dombivli"),
  C("Vasai-Virar", "maharashtra", "Vasai", "Virar", "Vasai Virar"), C("Panvel", "maharashtra"), C("Bhandara", "maharashtra"), C("Amravati", "maharashtra"),
  C("Hyderabad", "telangana", "Secunderabad"), C("Warangal", "telangana"), C("Karimnagar", "telangana"), C("Nizamabad", "telangana"), C("Khammam", "telangana"),
  C("Delhi", "delhi", "New Delhi", "Delhi NCR", "NCR"), C("Gurugram", "haryana", "Gurgaon"), C("Faridabad", "haryana"), C("Panipat", "haryana"), C("Karnal", "haryana"), C("Sonipat", "haryana", "Sonepat"),
  C("Noida", "uttar-pradesh", "Greater Noida"), C("Ghaziabad", "uttar-pradesh", "Sahibabad"), C("Lucknow", "uttar-pradesh"), C("Kanpur", "uttar-pradesh"), C("Varanasi", "uttar-pradesh", "Benares", "Banaras"), C("Agra", "uttar-pradesh"),
  C("Meerut", "uttar-pradesh"), C("Prayagraj", "uttar-pradesh", "Allahabad"), C("Gorakhpur", "uttar-pradesh"), C("Bareilly", "uttar-pradesh"), C("Aligarh", "uttar-pradesh"), C("Mathura", "uttar-pradesh"),
  C("Ahmedabad", "gujarat"), C("Surat", "gujarat"), C("Rajkot", "gujarat"), C("Vadodara", "gujarat", "Baroda"), C("Gandhinagar", "gujarat"), C("Bhavnagar", "gujarat"), C("Jamnagar", "gujarat"),
  C("Kochi", "kerala", "Cochin", "Ernakulam"), C("Thiruvananthapuram", "kerala", "Trivandrum"), C("Kozhikode", "kerala", "Calicut"), C("Thrissur", "kerala", "Trichur"), C("Kollam", "kerala", "Quilon"), C("Kannur", "kerala"),
  C("Kolkata", "west-bengal", "Calcutta"), C("Howrah", "west-bengal"), C("Durgapur", "west-bengal"), C("Siliguri", "west-bengal"), C("Asansol", "west-bengal"),
  C("Jaipur", "rajasthan"), C("Jodhpur", "rajasthan"), C("Udaipur", "rajasthan"), C("Kota", "rajasthan"), C("Ajmer", "rajasthan"), C("Bikaner", "rajasthan"),
  C("Bhopal", "madhya-pradesh"), C("Indore", "madhya-pradesh"), C("Jabalpur", "madhya-pradesh"), C("Gwalior", "madhya-pradesh"),
  C("Raipur", "chhattisgarh"), C("Bhilai", "chhattisgarh"), C("Bilaspur", "chhattisgarh"),
  C("Bhubaneswar", "odisha"), C("Cuttack", "odisha"), C("Rourkela", "odisha"),
  C("Visakhapatnam", "andhra-pradesh", "Vizag", "Vishakhapatnam"), C("Vijayawada", "andhra-pradesh"), C("Guntur", "andhra-pradesh"), C("Tirupati", "andhra-pradesh"), C("Nellore", "andhra-pradesh"), C("Amaravati", "andhra-pradesh"),
  C("Patna", "bihar"), C("Gaya", "bihar"), C("Ranchi", "jharkhand"), C("Jamshedpur", "jharkhand"), C("Dhanbad", "jharkhand"),
  C("Guwahati", "assam"), C("Dibrugarh", "assam"), C("Imphal", "manipur"), C("Shillong", "meghalaya"), C("Agartala", "tripura"), C("Gangtok", "sikkim"),
  C("Chandigarh", "chandigarh"), C("Ludhiana", "punjab"), C("Amritsar", "punjab"), C("Jalandhar", "punjab"), C("Mohali", "punjab", "SAS Nagar"), C("Dehradun", "uttarakhand"), C("Haridwar", "uttarakhand"),
  C("Shimla", "himachal-pradesh"), C("Panaji", "goa", "Panjim"), C("Margao", "goa"), C("Srinagar", "jammu-and-kashmir"), C("Jammu", "jammu-and-kashmir"), C("Leh", "ladakh"), C("Puducherry", "puducherry", "Pondicherry"),
  C("Port Blair", "andaman-and-nicobar-islands"), C("Silvassa", "dadra-and-nagar-haveli-and-daman-and-diu"), C("Daman", "dadra-and-nagar-haveli-and-daman-and-diu"),
];
// the cities of data.ts that are not above (kept in step with it)
for (const c of CITIES) {
  const st = c.stateSlug === "delhi-ncr" ? (c.slug === "gurugram" || c.slug === "faridabad" ? "haryana" : c.slug === "delhi" ? "delhi" : "uttar-pradesh") : c.stateSlug;
  if (!CITY_DEFS.some((d) => looseName(d.name) === looseName(c.name) || d.aliases.some((a) => looseName(a) === looseName(c.name)))) CITY_DEFS.push(C(c.name, st));
}

const CITY_LOOSE = new Map<string, CityDef>();
for (const c of CITY_DEFS) for (const n of [c.name, ...c.aliases]) CITY_LOOSE.set(looseName(n), c);

export interface Geo {
  stateSlug: string | null;
  state: string | null;
  citySlug: string | null;
  city: string | null;
  /** the city is the same place as its state's page (Delhi in Delhi, Chandigarh in Chandigarh): it has no page of its own */
  merged: boolean;
}

const titleCase = (s: string) => s.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());

/** The city's address segment: its slug, with "-city" added when the slug would be read as something else (a trade or a fixed word of the directory's paths). */
export function citySegment(name: string): string {
  const s = slugify(name);
  return FACET_SLUGS.has(s) || RESERVED_SEGMENTS.has(s) || STATE_BY_SLUG.has(s) ? `${s}-city` : s;
}

const stateOfRaw = (raw: string): StateDef | null => {
  const k = looseName(raw);
  return k ? (STATE_LOOSE.get(k) ?? null) : null;
};

/** One state and one city for the free-text place of a company. Anything that cannot be placed leaves that part empty (the company then counts only on country-wide pages). */
export function geoOf(rawCity: string | null | undefined, rawState: string | null | undefined): Geo {
  const none: Geo = { stateSlug: null, state: null, citySlug: null, city: null, merged: false };
  const cityText = (rawCity ?? "").trim();
  const stateText = (rawState ?? "").trim();
  // the city: the first comma-separated part that is a known city, else the first part when it looks like a place name
  let city: CityDef | null = null;
  let unknown: string | null = null;
  if (cityText) {
    const parts = cityText.split(/[,/|]/).map((p) => p.trim()).filter(Boolean);
    for (const p of parts) {
      const c = CITY_LOOSE.get(looseName(p));
      if (c) {
        city = c;
        break;
      }
    }
    if (!city) {
      const first = parts.find((p) => !stateOfRaw(p) && /^[A-Za-z][A-Za-z .'-]{1,38}$/.test(p));
      if (first) unknown = titleCase(first.replace(/\s+/g, " "));
    }
  }
  // the state: the stated one when it is a real state, else the city's own; "Delhi NCR" is the city's state (Noida is in Uttar Pradesh, Gurugram in Haryana), or Delhi
  let st = stateText ? stateOfRaw(stateText) : null;
  if (stateText && /^delhi\s*ncr$|^ncr$/i.test(stateText)) st = city ? (STATE_BY_SLUG.get(city.state) ?? null) : (STATE_BY_SLUG.get("delhi") ?? null);
  if (!st && city) st = STATE_BY_SLUG.get(city.state) ?? null;
  if (!st) return none;
  const name = city?.name ?? unknown;
  if (!name) return { stateSlug: st.slug, state: st.name, citySlug: null, city: null, merged: false };
  const seg = citySegment(name);
  const merged = slugify(name) === st.slug;
  return { stateSlug: st.slug, state: st.name, citySlug: merged ? null : seg, city: name, merged };
}

/** Known cities of a state, for the "other cities" links and the nearby search (a city is only listed on a page when it has companies). */
export const knownCitiesOf = (stateSlug: string): string[] => CITY_DEFS.filter((c) => c.state === stateSlug).map((c) => c.name);

/** Every state of the directory's member forms, as written there ("Delhi NCR" is the one not found among the 36: it is placed by city). */
export const FORM_STATE_NAMES: string[] = STATES.map((s) => s.name);
