import { liveDb, LiveReviewError } from './google-business/live-reviews';
import type { ReviewActor } from './review-workspaces';

/**
 * Review gap: the businesses that actually outrank this location in its heat map scans, compared on Google
 * rating, review count and review pace. Everything comes from scans already paid for (each scan point saves
 * the rating and review count of every business it found), so this costs nothing extra.
 */

export type GapRow = { runId: string; at: string; ownPlaceId: string | null; placeId: string; title: string; reviews: number | null; rating: number | null; weight: number };
export type GapBusiness = { placeId: string; title: string; rating: number | null; reviews: number | null; perWeek: number | null; visibility: number | null };
export type ReviewGap = {
  scanDate: string | null;
  you: GapBusiness | null;
  rivals: (GapBusiness & { gap: number | null })[];
  ratingGoal: { target: number; fiveStars: number } | null;
};

const DAY = 86_400_000;

/** About how many 5-star reviews take a displayed rating to `target` (Google shows one decimal, so the bar is target − 0.05). */
export function fiveStarsToShow(rating: number, reviews: number, target: number) {
  const bar = target - 0.05;
  if (rating >= bar || target > 5) return 0;
  return Math.ceil((reviews * (bar - rating)) / (5 - bar));
}

/** Reviews gained per week between the latest scan and the oldest scan at least 6 days (and at most 120 days) before it. */
function pace(rows: GapRow[], placeId: string, at: number, reviews: number | null) {
  if (reviews === null) return null;
  const older = rows
    .filter((r) => r.placeId === placeId && r.reviews !== null && at - Date.parse(r.at) >= 6 * DAY && at - Date.parse(r.at) <= 120 * DAY)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))[0];
  if (!older) return null;
  const weeks = (at - Date.parse(older.at)) / (7 * DAY);
  return Math.max(0, Math.round(((reviews - (older.reviews ?? 0)) / weeks) * 10) / 10);
}

export function buildReviewGap(rows: GapRow[], limit = 5): ReviewGap {
  const latestRun = [...rows].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
  if (!latestRun) return { scanDate: null, you: null, rivals: [], ratingGoal: null };
  const latest = rows.filter((r) => r.runId === latestRun.runId);
  const at = Date.parse(latestRun.at), total = latest.reduce((sum, r) => sum + r.weight, 0);
  const shape = (r: GapRow): GapBusiness => ({ placeId: r.placeId, title: r.title, rating: r.rating, reviews: r.reviews, perWeek: pace(rows, r.placeId, at, r.reviews), visibility: total > 0 ? Math.round((r.weight / total) * 1000) / 10 : null });
  const own = latest.find((r) => r.placeId === latestRun.ownPlaceId);
  const you = own ? shape(own) : null;
  const rivals = latest.filter((r) => r !== own).sort((a, b) => b.weight - a.weight).slice(0, limit)
    .map((r) => ({ ...shape(r), gap: r.reviews !== null && you?.reviews != null ? r.reviews - you.reviews : null }));
  let ratingGoal: ReviewGap['ratingGoal'] = null;
  if (you?.rating != null && you.reviews && you.rating < 5) {
    const target = Math.min(5, Math.round(you.rating * 10 + 1) / 10);
    ratingGoal = { target, fiveStars: fiveStarsToShow(you.rating, you.reviews, target) };
  }
  return { scanDate: latestRun.at, you, rivals, ratingGoal };
}

// A weekly scan is split over several runs (one per batch of keywords), so results are grouped by scan week.
/** Review gap for one of the signed-in customer's locations (or any location for an admin). */
export async function reviewGapSnapshot(actor: ReviewActor, businessId: string, sql = liveDb()) {
  const email = actor.kind === 'customer' ? actor.email.trim().toLowerCase() : '';
  const [location] = await sql`SELECT b.id FROM businesses b JOIN customers c ON c.id=b.customer_id
    WHERE b.id=${businessId} AND c.account_status='active' AND (${actor.kind === 'admin'} OR lower(c.email)=${email})`;
  if (!location) throw new LiveReviewError('Location unavailable.', 404);
  const rows = await sql`SELECT r.period::text AS run_id, max(r.created_at) AS created_at, max(r.anchor->>'placeId') AS own_place_id, c->>'placeId' AS place_id,
      max(c->>'title') AS title, max((c->>'reviews')::int) AS reviews, max((c->>'rating')::numeric) AS rating, sum(1.0/(c->>'rank')::int) AS weight
    FROM local_rank_runs r
    JOIN local_rank_points p ON p.run_id=r.id AND p.state='complete' AND p.competitors IS NOT NULL
    CROSS JOIN LATERAL jsonb_array_elements(p.competitors) c
    WHERE r.business_id=${businessId} AND r.created_at>now()-interval '130 days' AND (c->>'rank')::int BETWEEN 1 AND 20 AND c->>'placeId' IS NOT NULL
    GROUP BY r.period, c->>'placeId'`;
  return buildReviewGap(rows.map((r) => ({
    runId: String(r.run_id), at: new Date(r.created_at as string).toISOString(), ownPlaceId: (r.own_place_id as string | null) ?? null,
    placeId: String(r.place_id), title: String(r.title || 'Business'), reviews: r.reviews === null ? null : Number(r.reviews),
    rating: r.rating === null ? null : Number(r.rating), weight: Number(r.weight) || 0,
  })));
}
