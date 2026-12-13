// A company's profile extras (logo, search keywords, coverage radius, products and services): the pure rules (no database, no network), so they can be unit-tested.

export const MAX_KEYWORDS = 20;
export const MAX_PRODUCTS = 40;
export const MAX_PROJECTS = 30;
export const MAX_PRODUCT_KEYWORDS = 10; // search keywords of one product or service
export const MAX_COVERS = 5; // pictures in a company's cover slideshow
export const MAX_IMAGE_BYTES = 300 * 1024; // the browser shrinks a picture before sending it
export const MAX_RADIUS_KM = 3000;

export const RATE_UNITS = ["sq.ft", "sq.m", "cu.m", "running metre", "piece", "kg", "tonne", "bag", "litre", "day", "month", "job"] as const;

export interface ProfileInput {
  keywords: string[];
  radius_km: number | null;
}

export interface ProductInput {
  kind: "product" | "service";
  name: string;
  description: string | null;
  rate: number | null; // rupees; null = "Rate on request"
  unit: string | null;
  keywords: string[]; // what a buyer would type to find it
}

export type Checked<T> = { ok: true; value: T } | { ok: false; field: string; message: string };

const text = (v: unknown, max: number): string | null => (typeof v === "string" ? v.trim().slice(0, max) || null : null);

/** "Flooring Contractor, Epoxy" -> two keywords; repeats (whatever the capitals) are dropped. */
export function parseKeywords(raw: unknown): string[] {
  const parts = typeof raw === "string" ? raw.split(/[,;\n]+/) : Array.isArray(raw) ? raw : [];
  const out: string[] = [];
  for (const p of parts) {
    const k = text(p, 40);
    if (k && !out.some((x) => x.toLowerCase() === k.toLowerCase())) out.push(k);
  }
  return out.slice(0, MAX_KEYWORDS);
}

export function parseProfile(b: Record<string, unknown>): Checked<ProfileInput> {
  let radius: number | null = null;
  if (b.radius_km !== undefined && b.radius_km !== null && String(b.radius_km).trim() !== "") {
    radius = Number(b.radius_km);
    if (!Number.isInteger(radius) || radius < 1 || radius > MAX_RADIUS_KM) return { ok: false, field: "radius_km", message: `Enter the distance you cover in whole kilometres, from 1 to ${MAX_RADIUS_KM}.` };
  }
  return { ok: true, value: { keywords: parseKeywords(b.keywords), radius_km: radius } };
}

export function parseProduct(b: Record<string, unknown>): Checked<ProductInput> {
  const name = text(b.name, 120);
  if (!name) return { ok: false, field: "name", message: "Enter the name of the product or service." };
  let rate: number | null = null;
  const raw = typeof b.rate === "string" ? b.rate.replace(/[,\s₹]/g, "") : b.rate;
  if (raw !== undefined && raw !== null && raw !== "") {
    rate = Number(raw);
    if (!Number.isFinite(rate) || rate <= 0 || rate > 1e10) return { ok: false, field: "rate", message: "Enter the rate in rupees as a number, or leave it empty." };
  }
  return { ok: true, value: { kind: b.kind === "service" ? "service" : "product", name, description: text(b.description, 400), rate, unit: rate === null ? null : text(b.unit, 30), keywords: parseKeywords(b.keywords).slice(0, MAX_PRODUCT_KEYWORDS) } };
}

export const EMPLOYEE_RANGES = ["Up to 10 people", "11 to 50 people", "51 to 200 people", "201 to 500 people", "More than 500 people"] as const;
export const TURNOVER_RANGES = ["Below ₹40 lakh", "₹40 lakh to 1.5 crore", "₹1.5 to 5 crore", "₹5 to 25 crore", "₹25 to 100 crore", "Above ₹100 crore"] as const;
export const PAYMENT_MODES = ["UPI", "Bank transfer (NEFT / RTGS)", "Net banking", "Cards", "Cheque / Demand draft", "Cash"] as const;
export const PROPERTY_TYPES = ["Residential", "Commercial", "Industrial", "Institutional", "Infrastructure"] as const;

export interface BusinessDetails {
  summary: string | null;
  project_min: number | null; // rupees: the smallest typical project
  project_max: number | null; // rupees: the largest typical project
  address: string | null; // the office address as the company writes it; shown openly, unlike the contact address
  established: number | null;
  employees: string | null;
  turnover: string | null;
  gstin: string | null; // the public page only ever gets the masked form (maskGstin)
  udyam: string | null; // likewise (maskUdyam)
  payment_modes: string[];
  property_types: string[];
}

export function parseBusiness(b: Record<string, unknown>, thisYear = new Date().getFullYear()): Checked<BusinessDetails> {
  let established: number | null = null;
  if (String(b.established ?? "").trim() !== "") {
    established = Number(b.established);
    if (!Number.isInteger(established) || established < 1850 || established > thisYear) return { ok: false, field: "established", message: `Enter the year the business started, from 1850 to ${thisYear}.` };
  }
  // The typical project size is typed in lakh (1 lakh = 100,000 rupees) and kept in rupees.
  const lakh = (v: unknown): number | null | "bad" => {
    const raw = typeof v === "string" ? v.replace(/[,\s]/g, "") : v;
    if (raw === undefined || raw === null || raw === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 && n <= 1_000_000 ? Math.round(n * 100_000) : "bad";
  };
  const pmin = lakh(b.project_min_lakh);
  const pmax = lakh(b.project_max_lakh);
  if (pmin === "bad" || pmax === "bad") return { ok: false, field: "project_min_lakh", message: "Enter the project size in lakh as a number, for example 20 or 2.5." };
  if (pmin !== null && pmax !== null && pmin > pmax) return { ok: false, field: "project_min_lakh", message: "The smallest project cannot be bigger than the largest." };
  const gstin = text(b.gstin, 20)?.toUpperCase().replace(/\s/g, "") ?? null;
  if (gstin && !/^\d{2}[A-Z0-9]{13}$/.test(gstin)) return { ok: false, field: "gstin", message: "A GSTIN has 15 letters and digits and starts with the 2-digit state code." };
  const udyam = text(b.udyam, 30)?.toUpperCase().replace(/\s/g, "") ?? null;
  if (udyam && !/^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/.test(udyam)) return { ok: false, field: "udyam", message: "Enter the Udyam number as UDYAM-XX-00-0000000, or leave it empty." };
  const oneOf = (list: readonly string[], v: unknown) => (typeof v === "string" && list.includes(v) ? v : null);
  const someOf = (list: readonly string[], v: unknown) => list.filter((x) => Array.isArray(v) && v.includes(x));
  return {
    ok: true,
    value: {
      summary: text(b.summary, 2000),
      project_min: pmin,
      project_max: pmax,
      address: text(b.address, 300),
      established,
      employees: oneOf(EMPLOYEE_RANGES, b.employees),
      turnover: oneOf(TURNOVER_RANGES, b.turnover),
      gstin,
      udyam,
      payment_modes: someOf(PAYMENT_MODES, b.payment_modes),
      property_types: someOf(PROPERTY_TYPES, b.property_types),
    },
  };
}

/** Rupees as people write them: 2000000 -> "₹20 lakh", 20000000 -> "₹2 crore". */
export function rupeeText(n: number): string {
  if (n >= 10_000_000) return `₹${+(n / 10_000_000).toFixed(2)} crore`;
  if (n >= 100_000) return `₹${+(n / 100_000).toFixed(2)} lakh`;
  return `₹${n.toLocaleString("en-IN")}`;
}

/** "₹20 lakh – ₹2 crore"; one end alone reads "From ..." or "Up to ..."; null when neither is given. */
export function projectRange(min: number | null, max: number | null): string | null {
  if (min !== null && max !== null) return min === max ? rupeeText(min) : `${rupeeText(min)} – ${rupeeText(max)}`;
  if (min !== null) return `From ${rupeeText(min)}`;
  return max !== null ? `Up to ${rupeeText(max)}` : null;
}

/** "33ABCDE1234F1ZK" -> "33**********1ZK": the state code and the last three characters only. */
export const maskGstin = (v: string | null | undefined): string | null => (v && v.length === 15 ? `${v.slice(0, 2)}${"*".repeat(10)}${v.slice(-3)}` : null);

/** "UDYAM-TN-02-0012329" -> "UDYAM-TN-**-*****29". */
export const maskUdyam = (v: string | null | undefined): string | null => {
  const m = /^UDYAM-([A-Z]{2})-\d{2}-\d{5}(\d{2})$/.exec(v ?? "");
  return m ? `UDYAM-${m[1]}-**-*****${m[2]}` : null;
};

export interface ProjectInput {
  title: string;
  client: string | null; // who the work was done for
  location: string | null; // the city
  year: number | null;
  description: string | null;
}

export function parseProject(b: Record<string, unknown>, thisYear = new Date().getFullYear()): Checked<ProjectInput> {
  const title = text(b.title, 120);
  if (!title) return { ok: false, field: "title", message: "Enter the name of the project." };
  let year: number | null = null;
  if (String(b.year ?? "").trim() !== "") {
    year = Number(b.year);
    if (!Number.isInteger(year) || year < 1950 || year > thisYear) return { ok: false, field: "year", message: `Enter the year the project was done, from 1950 to ${thisYear}.` };
  }
  return { ok: true, value: { title, client: text(b.client, 120), location: text(b.location, 120), year, description: text(b.description, 600) } };
}

export interface ImageFile {
  mime: "image/jpeg" | "image/png" | "image/webp";
  data: Buffer;
}

/** An uploaded picture as a data address. The type is read from the file's own first bytes, never from what the sender calls it; SVG and everything else is refused. */
export function parseImage(raw: unknown): Checked<ImageFile> {
  const bad: Checked<ImageFile> = { ok: false, field: "image", message: "Choose a JPG, PNG or WebP picture." };
  if (typeof raw !== "string" || raw.length > MAX_IMAGE_BYTES * 2) return { ...bad, message: "The picture is too large." };
  const m = /^data:image\/[a-z+]+;base64,([A-Za-z0-9+/]+={0,2})$/.exec(raw);
  if (!m) return bad;
  const data = Buffer.from(m[1], "base64");
  if (data.length > MAX_IMAGE_BYTES) return { ...bad, message: "The picture is too large." };
  const mime =
    data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
      ? "image/jpeg"
      : data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
        ? "image/png"
        : data.subarray(0, 4).toString("latin1") === "RIFF" && data.subarray(8, 12).toString("latin1") === "WEBP"
          ? "image/webp"
          : null;
  return mime ? { ok: true, value: { mime, data } } : bad;
}

export const imageUrl = (id: string | null | undefined): string | null => (id ? `/api/company-images/${id}` : null);

export const rateText = (p: { rate: number | null; unit: string | null }): string =>
  p.rate === null ? "Rate on request" : `₹ ${p.rate.toLocaleString("en-IN", { maximumFractionDigits: 2 })}${p.unit ? ` / ${p.unit}` : ""}`;
