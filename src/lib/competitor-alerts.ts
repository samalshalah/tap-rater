import { liveDb, LiveReviewError } from './google-business/live-reviews';
import type { ReviewActor } from './review-workspaces';

/**
 * Competitor alerts: what changed among the businesses competing with this location between its last two weekly
 * heat map scans. A rival took your spot for a keyword, a new business broke into the top 3, a rival's rating
 * passed yours, or a rival suddenly got a lot of reviews. Uses saved scans only, so it costs nothing extra.
 */

export type AlertRow = { period: string; at: string; ownPlaceId: string | null; keyword: string; placeId: string; title: string; reviews: number | null; rating: number | null; top3: number; average: number };
export type CompetitorAlert = { kind: 'overtook' | 'new_top3' | 'rating' | 'reviews'; keyword: string | null; placeId: string; title: string; text: string };
export type CompetitorAlerts = { scanDate: string | null; previousDate: string | null; alerts: CompetitorAlert[] };

/** A rival needs this many new reviews between two weekly scans to count as a burst. */
export const REVIEW_BURST = 8;

/** Businesses for one keyword in one scan, best first: most map points in the top 3, then best average rank. */
function order(rows: AlertRow[]) {
  return [...rows].sort((a, b) => b.top3 - a.top3 || a.average - b.average || a.title.localeCompare(b.title));
}

export function buildCompetitorAlerts(rows: AlertRow[], limit = 8): CompetitorAlerts {
  const periods = [...new Set(rows.map((r) => r.period))].sort().reverse();
  const [latest, previous] = periods;
  const scanDate = latest ? rows.filter((r) => r.period === latest).map((r) => r.at).sort().reverse()[0] : null;
  const previousDate = previous ? rows.filter((r) => r.period === previous).map((r) => r.at).sort().reverse()[0] : null;
  if (!latest || !previous) return { scanDate, previousDate, alerts: [] };
  const own = rows.find((r) => r.period === latest && r.ownPlaceId)?.ownPlaceId ?? null;
  const alerts: CompetitorAlert[] = [];
  const now = rows.filter((r) => r.period === latest), before = rows.filter((r) => r.period === previous);

  for (const keyword of [...new Set(now.map((r) => r.keyword))].sort()) {
    const current = order(now.filter((r) => r.keyword === keyword)), earlier = order(before.filter((r) => r.keyword === keyword));
    if (!earlier.length) continue; // Keyword added this week: nothing to compare with.
    const pos = (list: AlertRow[], placeId: string | null) => { const i = list.findIndex((r) => r.placeId === placeId); return i < 0 ? Infinity : i; };
    const youNow = pos(current, own), youBefore = pos(earlier, own);
    for (const rival of current.slice(0, 3)) {
      if (rival.placeId === own || rival.top3 === 0) continue;
      const nowPos = pos(current, rival.placeId), beforePos = pos(earlier, rival.placeId);
      if (own && nowPos < youNow && beforePos > youBefore) {
        alerts.push({ kind: 'overtook', keyword, placeId: rival.placeId, title: rival.title, text: `${rival.title} moved ahead of you for “${keyword}” and now shows in the top 3 at more spots on the map than you.` });
      } else if (beforePos >= 3) {
        alerts.push({ kind: 'new_top3', keyword, placeId: rival.placeId, title: rival.title, text: `${rival.title} broke into the top 3 for “${keyword}” this week.` });
      }
    }
  }

  // Rating and review changes, for the businesses that matter: in the top 5 of any keyword this week.
  const latestFor = (list: AlertRow[], placeId: string) => list.find((r) => r.placeId === placeId);
  const you = own ? latestFor(now, own) : undefined, youEarlier = own ? latestFor(before, own) : undefined;
  const relevant = new Set(
    [...new Set(now.map((r) => r.keyword))].flatMap((k) => order(now.filter((r) => r.keyword === k)).slice(0, 5).map((r) => r.placeId)),
  );
  for (const placeId of [...relevant].sort()) {
    if (placeId === own) continue;
    const rival = latestFor(now, placeId)!, earlier = latestFor(before, placeId);
    if (!earlier) continue;
    if (you?.rating != null && youEarlier?.rating != null && rival.rating != null && earlier.rating != null && rival.rating > you.rating && earlier.rating <= youEarlier.rating)
      alerts.push({ kind: 'rating', keyword: null, placeId, title: rival.title, text: `${rival.title} is now rated ${rival.rating}★, above your ${you.rating}★.` });
    if (rival.reviews != null && earlier.reviews != null && rival.reviews - earlier.reviews >= REVIEW_BURST) {
      const gained = rival.reviews - earlier.reviews, yours = you?.reviews != null && youEarlier?.reviews != null ? Math.max(0, you.reviews - youEarlier.reviews) : null;
      alerts.push({ kind: 'reviews', keyword: null, placeId, title: rival.title, text: `${rival.title} got ${gained} new Google reviews since the last scan${yours != null ? ` (you got ${yours})` : ''}.` });
    }
  }
  const rank = { overtook: 0, rating: 1, new_top3: 2, reviews: 3 } as const;
  return { scanDate, previousDate, alerts: alerts.sort((a, b) => rank[a.kind] - rank[b.kind]).slice(0, limit) };
}

/** Competitor alerts for one of the signed-in customer's locations (or any location for an admin). */
export async function competitorAlertsSnapshot(actor: ReviewActor, businessId: string, sql = liveDb()) {
  const email = actor.kind === 'customer' ? actor.email.trim().toLowerCase() : '';
  const [location] = await sql`SELECT b.id FROM businesses b JOIN customers c ON c.id=b.customer_id
    WHERE b.id=${businessId} AND c.account_status='active' AND (${actor.kind === 'admin'} OR lower(c.email)=${email})`;
  if (!location) throw new LiveReviewError('Location unavailable.', 404);
  // A weekly scan is split over several runs (one per batch of keywords), so results are grouped by scan week.
  const rows = await sql`WITH weeks AS (SELECT DISTINCT period FROM local_rank_runs WHERE business_id=${businessId} ORDER BY period DESC LIMIT 2)
    SELECT r.period::text AS period, max(r.created_at) AS created_at, max(r.anchor->>'placeId') AS own_place_id, t.keyword, c->>'placeId' AS place_id,
      max(c->>'title') AS title, max((c->>'reviews')::int) AS reviews, max((c->>'rating')::numeric) AS rating,
      count(DISTINCT p.point_index) FILTER (WHERE (c->>'rank')::int<=3) AS top3, avg((c->>'rank')::int) AS average
    FROM local_rank_runs r JOIN weeks w ON w.period=r.period
    JOIN local_rank_points p ON p.run_id=r.id AND p.state='complete' AND p.competitors IS NOT NULL
    JOIN local_heatmap_tracks t ON t.id=p.track_id AND t.business_id=r.business_id
    CROSS JOIN LATERAL jsonb_array_elements(p.competitors) c
    WHERE r.business_id=${businessId} AND (c->>'rank')::int BETWEEN 1 AND 20 AND c->>'placeId' IS NOT NULL
    GROUP BY r.period, t.keyword, c->>'placeId'`;
  return buildCompetitorAlerts(rows.map((r) => ({
    period: String(r.period), at: new Date(r.created_at as string).toISOString(), ownPlaceId: (r.own_place_id as string | null) ?? null,
    keyword: String(r.keyword), placeId: String(r.place_id), title: String(r.title || 'Business'),
    reviews: r.reviews === null ? null : Number(r.reviews), rating: r.rating === null ? null : Number(r.rating),
    top3: Number(r.top3) || 0, average: Number(r.average) || 21,
  })));
}
