// The installable Bidcore programs (Windows, run on the customer's own computer; see bidcoreai/desktop). Each is a separate program with its own database and
// licence. Every program starts with a 30-day free trial on its own, with no licence file and no card; when the trial ends it does not open, and the yearly
// subscription (a signed licence file, issued after a request) keeps it running. Yearly only - there is no monthly option.

export interface SoftwareProduct {
  key: "tender-connect" | "takeoff-india" | "takeoff-us"; // = the desktop/products file name = the licence generator's --product
  name: string;
  country: string;
  blurb: string;
  features: string[];
  installer: string; // the file name on the release
  available: boolean; // false until the installer is published as a release asset
}

export const SOFTWARE: SoftwareProduct[] = [
  {
    key: "tender-connect",
    name: "Starter Lite: Tender Connect",
    country: "India",
    blurb: "Create tenders, find contractors and compare quotations, from your own computer.",
    features: ["Tender packages with BOQ and bid form", "Quotation comparison and Go / No-Go checks", "Invitations to Bidcore directory companies", "Company profile and Bidcore contractor network"],
    installer: "BidcoreAI-TenderConnect-Setup.exe",
    available: true, // release tender-connect-v0.2.3 on GitHub (the file is 263 MB; SHA-256 FFC0A2F7DE3F9A1A48749A6CAAAF82A75E78B6E4DF674E48DF041FF1BAB4CD17)
  },
  {
    key: "takeoff-india",
    name: "Starter Lite: Takeoff (India)",
    country: "India",
    blurb: "Digital quantity takeoff from drawings, with CPWD, E&M and MoRTH cost databases.",
    features: ["Takeoff from PDF drawings", "Project list and settings", "CPWD, E&M and MoRTH cost databases", "Works offline, your data stays on your computer"],
    installer: "BidcoreAI-Takeoff-IN-Setup.exe",
    available: false,
  },
  {
    key: "takeoff-us",
    name: "Starter Lite: Takeoff (United States)",
    country: "United States",
    blurb: "Digital quantity takeoff from drawings, with US cost databases and units.",
    features: ["Takeoff from PDF drawings", "Project list and settings", "US cost databases", "Works offline, your data stays on your computer"],
    installer: "BidcoreAI-Takeoff-US-Setup.exe",
    available: false,
  },
];

export const TRIAL_DAYS = 30;
/** The Windows programs are PAUSED (decision of 2026-12-19): bidcore.in is presented as the online contractor and tendering network. While true, no page offers a download, a licence
 *  purchase or the yearly price, and every /download/<product> link goes to the Tender Connect information page. The desktop source code, the licence gateway (/api/software/*) and the
 *  database tables stay exactly as they are, so a later release can switch this back to false. */
export const DESKTOP_PAUSED = true;
/** Where the old download links, the licence purchase page and the sign-in tabs lead while the desktop programs are paused. */
export const TENDER_CONNECT_INFO = "/products/tender-connect";
// Installers are public release files of this website's repository (a public repository: free hosting). Without a valid licence the program does nothing after the trial.
export const RELEASES_REPO = "archbarkhash-source/bidcore_website";
export const downloadUrl = (p: SoftwareProduct) => `https://github.com/${RELEASES_REPO}/releases/latest/download/${p.installer}`;
export const productOf = (key: string | undefined | null) => SOFTWARE.find((p) => p.key === key);

/** The address the Download buttons point to: our own route, which asks for a website account first and only then sends the visitor to the installer. */
export const downloadPath = (p: SoftwareProduct) => `/download/${p.key}`;

/** What /download/<product> does: no account -> sign up / sign in first (and land on the product page's download section); an unknown or unpublished program -> not found; otherwise the installer. */
export type DownloadDecision = { kind: "info"; to: string } | { kind: "sign-in"; to: string } | { kind: "installer"; to: string; product: SoftwareProduct["key"] } | { kind: "not-found" };
export function downloadDecision(key: string, signedIn: boolean): DownloadDecision {
  if (DESKTOP_PAUSED) return { kind: "info", to: TENDER_CONNECT_INFO };
  const p = productOf(key);
  if (!p || !p.available) return { kind: "not-found" };
  // Signing up for the desktop program ends on the Download and Request a demo section of the product page (not at the top of it), where the Download button is.
  if (!signedIn) return { kind: "sign-in", to: `/sign-in?product=tender-connect&platform=desktop&next=${encodeURIComponent(`/products/${p.key}#get-it`)}` };
  return { kind: "installer", to: downloadUrl(p), product: p.key };
}
