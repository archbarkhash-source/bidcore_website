// Shared by the /api/software/public-tenders routes (the installed Tender Connect program reads public tenders through bidcore.in).
import type { Tender } from "@/lib/bidcore-api";

export const PUBLIC_TENDER_HOURLY_LIMIT = 200;

/** The fields the program shows (never more than the public page shows). */
export function brief(t: Tender) {
  return {
    slug: t.slug, title: t.title, reference_no: t.reference_no, organization: t.organization, category: t.category, state: t.state, city: t.city, location: t.location,
    value_inr: t.value_inr, summary: t.summary, closing_date: t.closing_date, status: t.status, submission_mode: t.submission_mode, published_at: t.published_at,
    amendment_count: t.amendment_count, url: `https://www.bidcore.in/tenders/${encodeURIComponent(t.slug)}`,
  };
}
