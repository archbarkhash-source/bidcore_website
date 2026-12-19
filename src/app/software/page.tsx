import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TENDER_CONNECT_INFO } from "@/lib/software";

export const metadata: Metadata = { title: "Tender Connect | Bidcore", robots: { index: false, follow: true } };

// The Windows download page is retired while the desktop programs are paused (DESKTOP_PAUSED in lib/software.ts): visitors go to the Tender Connect information page.
export default function SoftwarePage() {
  redirect(TENDER_CONNECT_INFO);
}
