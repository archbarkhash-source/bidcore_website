// The steps of a company profile, in the order of the public company page. A member goes through them on Add company (step 1) and My Company (all of them), like the admin on the Companies screen.
export const PROFILE_STEPS = [
  { key: "basic", label: "Basic details", help: "Your company name, type, location, contact and logo. This is what Find Contractors shows first." },
  { key: "about", label: "About Us", help: "Describe your company in a few lines. It is shown at the top of your company page." },
  { key: "projects", label: "Projects", help: "Show work you have done, each with a picture, a place and a year." },
  { key: "business", label: "Business", help: "Typical project size, address, number of employees, yearly turnover, who you serve and how you are paid." },
  { key: "services", label: "Services", help: "The products and services you offer, with a rate if you wish. People can send you an enquiry for each." },
  { key: "areas", label: "Areas", help: "Search keywords, and how far from your base you work." },
  { key: "credentials", label: "Credentials", help: "Year of establishment, GSTIN and Udyam number. The numbers are shown only partly." },
  { key: "reviews", label: "Reviews", help: "Members rate your company on your page. You cannot edit a review." },
] as const;

export type ProfileStepKey = (typeof PROFILE_STEPS)[number]["key"];

export const isProfileStep = (v: unknown): v is ProfileStepKey => PROFILE_STEPS.some((s) => s.key === v);

/** The guided set-up: a member who has just added a company is taken through About Us ... Credentials one step at a time, with Skip and Exit on every step. */
export const GUIDED_STEPS: ProfileStepKey[] = ["about", "projects", "business", "services", "areas", "credentials"];

/** The address of a guided step; `continueTo` (a page of this site) is where Exit and Finish lead when the member came from somewhere, such as the free-trial sign-up. */
export const setupHref = (step: ProfileStepKey, continueTo?: string): string => `/my-company?step=${step}&setup=1${continueTo ? `&continue=${encodeURIComponent(continueTo)}` : ""}`;

/** A `continue` address is only ever a page of this site. */
export const safeContinue = (v: unknown): string | undefined => (typeof v === "string" && v.startsWith("/") && !v.startsWith("//") ? v : undefined);
