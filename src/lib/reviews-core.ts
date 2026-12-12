// Company reviews, the rules that need no database: what a review may contain, how the reviewer's name is shown and how the star summary is worked out.
// Imported by the review screens (browser) as well as the server, so no node-only imports here.

export const MAX_COMMENT = 1000;
export const REVIEWS_PER_USER_PER_DAY = 10;
export const REVIEW_STATUSES = ["published", "hidden"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export interface ReviewInput {
  stars: number; // 1 to 5
  comment: string | null;
}

export type Checked<T> = { ok: true; value: T } | { ok: false; message: string; field: string };

/** Control characters out, line breaks kept, runs of blank lines squeezed. Returns null when nothing is left. */
export function cleanComment(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const t = raw
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return t === "" ? null : t;
}

export function parseReview(b: Record<string, unknown>): Checked<ReviewInput> {
  const stars = typeof b.stars === "string" && b.stars.trim() !== "" ? Number(b.stars) : b.stars;
  if (typeof stars !== "number" || !Number.isInteger(stars) || stars < 1 || stars > 5) return { ok: false, field: "stars", message: "Choose from 1 to 5 stars." };
  const comment = cleanComment(b.comment);
  if (comment && comment.length > MAX_COMMENT) return { ok: false, field: "comment", message: `Keep the comment within ${MAX_COMMENT} characters.` };
  if (comment && comment.length < 5) return { ok: false, field: "comment", message: "Write a few words, or leave the comment empty." };
  return { ok: true, value: { stars, comment } };
}

/** "Rahul Sharma" -> "Rahul S."; one name stays as it is. The full name is never shown to the public. */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A Bidcore member";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

export interface ReviewSummary {
  count: number;
  average: number; // one decimal, 0 when there is no review
  counts: [number, number, number, number, number]; // how many reviews gave 1, 2, 3, 4 and 5 stars
}

export function summarise(stars: number[]): ReviewSummary {
  const counts: ReviewSummary["counts"] = [0, 0, 0, 0, 0];
  let sum = 0;
  for (const s of stars) {
    if (Number.isInteger(s) && s >= 1 && s <= 5) {
      counts[s - 1]++;
      sum += s;
    }
  }
  const count = counts.reduce((a, b) => a + b, 0);
  return { count, average: count ? Math.round((sum / count) * 10) / 10 : 0, counts };
}

export const EMPTY_SUMMARY: ReviewSummary = { count: 0, average: 0, counts: [0, 0, 0, 0, 0] };

export interface PublicReview {
  id: number;
  stars: number;
  comment: string | null;
  name: string; // shortName
  company: string; // the reviewer's own company, if any
  at: string; // ISO date
  edited: boolean;
  mine: boolean;
}

export interface AdminReview {
  id: number;
  companyId: number | null;
  company: string; // the reviewed company
  slug: string | null;
  stars: number;
  comment: string | null;
  status: ReviewStatus;
  reviewer: string; // full name
  reviewerEmail: string;
  reviewerCompany: string;
  at: string;
}
