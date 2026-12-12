// Indian PIN codes in the company search: the pure rules (no database, no network), so they can be unit-tested.
//
// A PIN code is 6 digits and never starts with 0. The first 3 digits name the postal sorting district, so two codes with the same first 3 digits are in the same
// area. That is how "near" is judged here; there is no distance search.

/** "400 001", "400001" -> "400001"; anything else (5 digits, letters, a leading 0) -> null. */
export function cleanPincode(raw: unknown): string | null {
  const digits = typeof raw === "string" ? raw.replace(/\s+/g, "") : "";
  return /^[1-9][0-9]{5}$/.test(digits) ? digits : null;
}

/** The first 3 digits of a code: its postal area. */
export const pinArea = (pin: string): string => pin.slice(0, 3);

// The city a code belongs to, for the large cities whose codes are well known. It lets a search by code also find a company that has only a city on file.
// Mumbai's 400 area also covers Thane and Navi Mumbai.
const CITY_OF_AREA: Record<string, string> = {
  "110": "Delhi",
  "400": "Mumbai",
  "411": "Pune",
  "440": "Nagpur",
  "380": "Ahmedabad",
  "500": "Hyderabad",
  "560": "Bengaluru",
  "600": "Chennai",
  "700": "Kolkata",
};

/** The city a code is known to be in, or null when it is not one of the large cities listed above. */
export const cityOfPincode = (pin: string): string | null => CITY_OF_AREA[pinArea(pin)] ?? null;

/** What the search asks for when someone types a 6-digit code in the location box: the code, its area and, if known, its city. null when it is not a code. */
export function pincodeSearch(typed: string | undefined): { pin: string; area: string; city: string | null } | null {
  const pin = cleanPincode(typed ?? "");
  return pin ? { pin, area: pinArea(pin), city: cityOfPincode(pin) } : null;
}

// SQL for a company's code: the one entered, else a 6-digit number found in its address. Nothing is written; this is only read.
export const PIN_SQL = `COALESCE(NULLIF(pincode, ''), substring(address from '(?:^|[^0-9])([1-9][0-9]{5})(?:[^0-9]|$)'))`;

// ---- Radius ----
// There is no street-level location on a company, so "within N km" is judged between CITY CENTRES: the centre of the searched city (or of the city a large-city PIN code
// belongs to) against the centre of each company's city. A company whose city is not in this table is found only when its city is the searched one.
// Approximate centre coordinates [latitude, longitude].
const CITY_CENTRE: Record<string, [number, number]> = {
  mumbai: [19.076, 72.8777], "navi mumbai": [19.033, 73.0297], thane: [19.2183, 72.9781], "kalyan": [19.2437, 73.1355], "vasai": [19.391, 72.8397], panvel: [18.9894, 73.1175],
  pune: [18.5204, 73.8567], "pimpri chinchwad": [18.6298, 73.7997], nashik: [19.9975, 73.7898], aurangabad: [19.8762, 75.3433], nagpur: [21.1458, 79.0882], kolhapur: [16.705, 74.2433],
  delhi: [28.6139, 77.209], "new delhi": [28.6139, 77.209], gurugram: [28.4595, 77.0266], gurgaon: [28.4595, 77.0266], noida: [28.5355, 77.391], "greater noida": [28.4744, 77.504],
  ghaziabad: [28.6692, 77.4538], sahibabad: [28.6806, 77.3394], faridabad: [28.4089, 77.3178], meerut: [28.9845, 77.7064], "chandigarh": [30.7333, 76.7794], ludhiana: [30.901, 75.8573],
  amritsar: [31.634, 74.8723], jaipur: [26.9124, 75.7873], jodhpur: [26.2389, 73.0243], udaipur: [24.5854, 73.7125], kota: [25.2138, 75.8648], agra: [27.1767, 78.0081],
  lucknow: [26.8467, 80.9462], kanpur: [26.4499, 80.3319], varanasi: [25.3176, 82.9739], prayagraj: [25.4358, 81.8463], dehradun: [30.3165, 78.0322], bhopal: [23.2599, 77.4126],
  indore: [22.7196, 75.8577], jabalpur: [23.1815, 79.9864], raipur: [21.2514, 81.6296], ahmedabad: [23.0225, 72.5714], gandhinagar: [23.2156, 72.6369], vadodara: [22.3072, 73.1812],
  surat: [21.1702, 72.8311], rajkot: [22.3039, 70.8022], bhubaneswar: [20.2961, 85.8245], visakhapatnam: [17.6868, 83.2185], vijayawada: [16.5062, 80.648], hyderabad: [17.385, 78.4867],
  secunderabad: [17.4399, 78.4983], bengaluru: [12.9716, 77.5946], bangalore: [12.9716, 77.5946], mysuru: [12.2958, 76.6394], mangaluru: [12.9141, 74.856], chennai: [13.0827, 80.2707],
  coimbatore: [11.0168, 76.9558], madurai: [9.9252, 78.1198], tiruchirappalli: [10.7905, 78.7047], kochi: [9.9312, 76.2673], thiruvananthapuram: [8.5241, 76.9366], kozhikode: [11.2588, 75.7804],
  kolkata: [22.5726, 88.3639], howrah: [22.5958, 88.2636], patna: [25.5941, 85.1376], ranchi: [23.3441, 85.3096], jamshedpur: [22.8046, 86.2029], guwahati: [26.1445, 91.7362],
  goa: [15.4909, 73.8278], panaji: [15.4909, 73.8278], srinagar: [34.0837, 74.7973], jammu: [32.7266, 74.857],
};

const rad = (d: number) => (d * Math.PI) / 180;
/** The straight-line distance in km between two [latitude, longitude] points. */
export function kmBetween(a: [number, number], b: [number, number]): number {
  const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export const RADIUS_CHOICES = [10, 25, 50, 100, 200] as const;

/** A radius that is one of the choices, or null. */
export const cleanRadius = (raw: unknown): number | null => {
  const n = Number(raw);
  return (RADIUS_CHOICES as readonly number[]).includes(n) ? n : null;
};

/** The centre a location box stands for: a large city's PIN code gives that city, a typed city name gives itself; null when the place is not known here. */
export function searchCentre(typed: string | undefined): { city: string; at: [number, number] } | null {
  const pin = pincodeSearch(typed);
  const name = (pin?.city ?? typed ?? "").trim().toLowerCase();
  const at = CITY_CENTRE[name];
  return at ? { city: name, at } : null;
}

/** The known city whose centre is nearest to a position (for "Use my current location"), as it is written in the directory; null when none is within 150 km or the position is not valid. */
export function nearestCity(lat: number, lng: number, maxKm = 150): { city: string; km: number } | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  let best: { city: string; km: number } | null = null;
  for (const [name, at] of Object.entries(CITY_CENTRE)) {
    if (name === "bangalore" || name === "gurgaon" || name === "new delhi") continue; // the same city under its other name
    const km = kmBetween([lat, lng], at);
    if (!best || km < best.km) best = { city: name, km };
  }
  if (!best || best.km > maxKm) return null;
  return { city: best.city.replace(/\b\w/g, (c) => c.toUpperCase()), km: Math.round(best.km) };
}

/** The cities (lower case) whose centre lies within `km` of the searched place, the place itself included; empty when the place is not known. */
export function citiesWithin(typed: string | undefined, km: number): string[] {
  const c = searchCentre(typed);
  return c ? Object.entries(CITY_CENTRE).filter(([, at]) => kmBetween(c.at, at) <= km).map(([name]) => name) : [];
}
