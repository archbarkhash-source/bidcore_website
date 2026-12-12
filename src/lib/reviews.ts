// Company reviews: a signed-in member gives a company 1 to 5 stars and may add a comment. One review per member per company (giving another one changes it). A review shows at once;
// the website admin can hide or delete any of them. A member cannot review their own company. Rules that need no database are in reviews-core.ts.
import "server-only";
import { db } from "@/lib/db";
import { ensureTables } from "@/lib/directory";
import { ensureSchema } from "@/lib/schema-version";
import { AdminError, adminAudit } from "@/lib/admin-tenders";
import { EMPTY_SUMMARY, REVIEW_STATUSES, shortName, summarise, type AdminReview, type PublicReview, type ReviewInput, type ReviewStatus, type ReviewSummary } from "@/lib/reviews-core";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS company_reviews (
     id          SERIAL PRIMARY KEY,
     company_key TEXT NOT NULL,
     user_id     TEXT NOT NULL,
     stars       SMALLINT NOT NULL CHECK (stars BETWEEN 1 AND 5),
     comment     TEXT,
     status      TEXT NOT NULL DEFAULT 'published',
     created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
     updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
     UNIQUE (company_key, user_id)
   )`,
  `CREATE INDEX IF NOT EXISTS company_reviews_company ON company_reviews (company_key, status)`,
];

export class ReviewError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function ensure() {
  await ensureTables();
  await ensureSchema("reviews", SCHEMA);
}

interface CompanyRow {
  id: number;
  key: string;
  name: string;
}
async function company(slug: string): Promise<CompanyRow | null> {
  if (!/^[a-z0-9][a-z0-9-]{0,200}$/.test(slug)) return null;
  return (await db.$queryRawUnsafe<CompanyRow[]>(`SELECT id, key, name FROM directory_companies WHERE slug = $1 AND listed = TRUE LIMIT 1`, slug))[0] ?? null;
}

/** The member's own company (their directory profile, or one linked to their Tender Connect account) cannot be reviewed by them. */
async function isOwn(userId: string, key: string): Promise<boolean> {
  if (key === `member:${userId}`) return true;
  try {
    return (
      (await db.$queryRawUnsafe<unknown[]>(`SELECT 1 FROM tc_account_company c JOIN tc_account_users u ON u.account_id = c.account_id WHERE c.company_key = $1 AND u.user_id = $2 LIMIT 1`, key, userId)).length > 0
    );
  } catch {
    return false; // the Tender Connect tables do not exist yet: nobody is linked
  }
}

export interface ReviewsOf {
  summary: ReviewSummary;
  reviews: PublicReview[];
  mine: PublicReview | null; // the signed-in member's own review, even when the admin has hidden it
  mineHidden: boolean;
  canReview: boolean;
  why: string | null; // when the member cannot review, in words
}

interface Row {
  id: number;
  stars: number;
  comment: string | null;
  status: string;
  created_at: Date;
  updated_at: Date;
  user_id: string;
  name: string | null;
  company_name: string | null;
}

const toPublic = (r: Row, me: string | null): PublicReview => ({
  id: r.id,
  stars: r.stars,
  comment: r.comment,
  name: shortName(r.name ?? ""),
  company: r.company_name ?? "",
  at: r.created_at.toISOString(),
  edited: r.updated_at.getTime() - r.created_at.getTime() > 60_000,
  mine: !!me && r.user_id === me,
});

/** The star summary of a company, for its heading. Zero reviews when the company or the table is not there. */
export async function summaryFor(slug: string): Promise<ReviewSummary> {
  try {
    await ensure();
    const c = await company(slug);
    if (!c) return EMPTY_SUMMARY;
    const rows = await db.$queryRawUnsafe<{ stars: number }[]>(`SELECT stars FROM company_reviews WHERE company_key = $1 AND status = 'published'`, c.key);
    return summarise(rows.map((r) => r.stars));
  } catch {
    return EMPTY_SUMMARY;
  }
}

/** The star average and the number of published reviews of many companies at once, by slug, for the company lists. A company with no review is left out; any failure gives an empty list. */
export async function summariesFor(slugs: string[]): Promise<Record<string, { average: number; count: number }>> {
  const list = [...new Set(slugs.filter((s) => /^[a-z0-9][a-z0-9-]{0,200}$/.test(s)))];
  if (list.length === 0) return {};
  try {
    await ensure();
    const rows = await db.$queryRawUnsafe<{ slug: string; avg: number | string; n: number | bigint }[]>(
      `SELECT d.slug, AVG(r.stars)::float8 AS avg, COUNT(*) AS n
         FROM company_reviews r JOIN directory_companies d ON d.key = r.company_key
        WHERE d.slug = ANY($1::text[]) AND r.status = 'published'
        GROUP BY d.slug`,
      list,
    );
    const out: Record<string, { average: number; count: number }> = {};
    for (const r of rows) {
      const count = Number(r.n);
      if (count > 0) out[r.slug] = { average: Math.round(Number(r.avg) * 10) / 10, count };
    }
    return out;
  } catch {
    return {};
  }
}

export async function reviewsFor(slug: string, userId: string | null): Promise<ReviewsOf | null> {
  await ensure();
  const c = await company(slug);
  if (!c) return null;
  const rows = await db.$queryRawUnsafe<Row[]>(
    `SELECT r.id, r.stars, r.comment, r.status, r.created_at, r.updated_at, r.user_id, u.name, u."companyName" AS company_name
       FROM company_reviews r LEFT JOIN users u ON u.id = r.user_id
      WHERE r.company_key = $1 AND (r.status = 'published' OR r.user_id = $2)
      ORDER BY r.created_at DESC LIMIT 200`,
    c.key,
    userId ?? "",
  );
  const shown = rows.filter((r) => r.status === "published");
  const mineRow = userId ? rows.find((r) => r.user_id === userId) : undefined;
  let canReview = !!userId;
  let why: string | null = userId ? null : "Sign in to review this company.";
  if (userId && (await isOwn(userId, c.key))) {
    canReview = false;
    why = "You cannot review your own company.";
  }
  return {
    summary: summarise(shown.map((r) => r.stars)),
    reviews: shown.map((r) => toPublic(r, userId)),
    mine: mineRow ? toPublic(mineRow, userId) : null,
    mineHidden: mineRow?.status === "hidden",
    canReview,
    why,
  };
}

/** Adds the member's review, or replaces the one they gave before (an admin's hiding of it stays). */
export async function saveReview(userId: string, slug: string, input: ReviewInput): Promise<void> {
  await ensure();
  const c = await company(slug);
  if (!c) throw new ReviewError(404, "This company was not found.");
  if (await isOwn(userId, c.key)) throw new ReviewError(403, "You cannot review your own company.");
  await db.$executeRawUnsafe(
    `INSERT INTO company_reviews (company_key, user_id, stars, comment) VALUES ($1, $2, $3, $4)
     ON CONFLICT (company_key, user_id) DO UPDATE SET stars = EXCLUDED.stars, comment = EXCLUDED.comment, updated_at = now()`,
    c.key,
    userId,
    input.stars,
    input.comment,
  );
}

export async function deleteOwnReview(userId: string, slug: string): Promise<void> {
  await ensure();
  const c = await company(slug);
  if (!c) throw new ReviewError(404, "This company was not found.");
  await db.$executeRawUnsafe(`DELETE FROM company_reviews WHERE company_key = $1 AND user_id = $2`, c.key, userId);
}

// ---- admin ----

interface AdminRow {
  id: number;
  stars: number;
  comment: string | null;
  status: string;
  created_at: Date;
  company_id: number | null;
  company_name: string | null;
  slug: string | null;
  name: string | null;
  email: string | null;
  user_company: string | null;
}

export async function adminReviews(f: { status: string; stars: number; q: string }): Promise<{ reviews: AdminReview[]; total: number; counts: Record<ReviewStatus, number> }> {
  await ensure();
  const where: string[] = [];
  const params: unknown[] = [];
  if ((REVIEW_STATUSES as readonly string[]).includes(f.status)) where.push(`r.status = $${params.push(f.status)}`);
  if (Number.isInteger(f.stars) && f.stars >= 1 && f.stars <= 5) where.push(`r.stars = $${params.push(f.stars)}`);
  const q = f.q.trim().slice(0, 80);
  if (q) {
    const like = `%${q.replace(/[!%_]/g, (c) => `!${c}`)}%`;
    const p = `$${params.push(like)}`;
    where.push(`(d.name ILIKE ${p} ESCAPE '!' OR u.name ILIKE ${p} ESCAPE '!' OR u.email ILIKE ${p} ESCAPE '!' OR r.comment ILIKE ${p} ESCAPE '!')`);
  }
  const rows = await db.$queryRawUnsafe<AdminRow[]>(
    `SELECT r.id, r.stars, r.comment, r.status, r.created_at, d.id AS company_id, d.name AS company_name, d.slug, u.name, u.email, u."companyName" AS user_company
       FROM company_reviews r
       LEFT JOIN directory_companies d ON d.key = r.company_key
       LEFT JOIN users u ON u.id = r.user_id
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY r.created_at DESC LIMIT 200`,
    ...params,
  );
  const tally = await db.$queryRawUnsafe<{ status: string; n: bigint }[]>(`SELECT status, COUNT(*) AS n FROM company_reviews GROUP BY status`);
  const counts: Record<ReviewStatus, number> = { published: 0, hidden: 0 };
  for (const t of tally) if (t.status === "published" || t.status === "hidden") counts[t.status] = Number(t.n);
  return {
    reviews: rows.map((r) => ({
      id: r.id,
      companyId: r.company_id,
      company: r.company_name ?? "(company removed)",
      slug: r.slug,
      stars: r.stars,
      comment: r.comment,
      status: r.status === "hidden" ? "hidden" : "published",
      reviewer: r.name ?? "(member removed)",
      reviewerEmail: r.email ?? "",
      reviewerCompany: r.user_company ?? "",
      at: r.created_at.toISOString(),
    })),
    total: rows.length,
    counts,
  };
}

export async function setReviewStatus(id: number, status: string, admin: string): Promise<void> {
  if (!Number.isInteger(id) || id < 1) throw new AdminError(400, "BAD_ID", "Choose a review.");
  if (status !== "published" && status !== "hidden") throw new AdminError(400, "BAD_STATUS", "Unknown status.");
  await ensure();
  const n = await db.$executeRawUnsafe(`UPDATE company_reviews SET status = $2 WHERE id = $1`, id, status);
  if (!n) throw new AdminError(404, "NOT_FOUND", "That review no longer exists.");
  await adminAudit(admin, status === "hidden" ? "review_hide" : "review_show", null, null, { id });
}

export async function deleteReview(id: number, admin: string): Promise<void> {
  if (!Number.isInteger(id) || id < 1) throw new AdminError(400, "BAD_ID", "Choose a review.");
  await ensure();
  const n = await db.$executeRawUnsafe(`DELETE FROM company_reviews WHERE id = $1`, id);
  if (!n) throw new AdminError(404, "NOT_FOUND", "That review no longer exists.");
  await adminAudit(admin, "review_delete", null, null, { id });
}
