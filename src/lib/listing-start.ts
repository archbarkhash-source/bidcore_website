// What a person chose on the Free Listing page, carried to the Add company form. The e-mail address stays in this browser tab's storage, so it never appears in a
// page address (page addresses are recorded by analytics); the company type is harmless and comes in the address (?type=...).
import { COMPANY_TYPES } from "@/lib/data";

const EMAIL_KEY = "bidcore-listing-email";

export function rememberListingEmail(email: string) {
  try {
    sessionStorage.setItem(EMAIL_KEY, email.trim().slice(0, 200));
  } catch {
    // storage may be switched off; the form is then simply empty
  }
}

export function startingChoice(): { email: string; type: string } {
  if (typeof window === "undefined") return { email: "", type: "" };
  const type = new URLSearchParams(window.location.search).get("type") ?? "";
  let email = "";
  try {
    email = sessionStorage.getItem(EMAIL_KEY) ?? "";
  } catch {
    // as above
  }
  return { email, type: (COMPANY_TYPES as readonly string[]).includes(type) ? type : "" };
}
