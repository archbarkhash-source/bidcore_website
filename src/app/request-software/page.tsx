import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TENDER_CONNECT_INFO } from "@/lib/software";

export const metadata: Metadata = { title: "Tender Connect | Bidcore", robots: { index: false, follow: true } };

// The desktop licence purchase is paused (see DESKTOP_PAUSED in lib/software.ts): the old "Buy annual licence" link now leads to the Tender Connect information page.
// The request form (components/SoftwareRequestForm.tsx) and its APIs are kept for a possible future release.
export default function RequestSoftwarePage() {
  redirect(TENDER_CONNECT_INFO);
}
