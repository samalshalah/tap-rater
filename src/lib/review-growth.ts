import type { ReviewActor } from "./review-workspaces";
import { authorizedLink, liveDb } from "./google-business/live-review-core";

const DAY = 86_400_000, MONTH_DAYS = 30.44, BEFORE_DAYS = 180;
export type ReviewGrowth = {
  startedAt: string | null;
  months: { month: string; reviews: number; rating: number | null }[];
  before: { reviews: number; perMonth: number; days: number } | null;
  after: { reviews: number; perMonth: number; days: number } | null;
  change: number | null;
  multiLink: { views30: number; reviewClicks30: number } | null;
};

/** Reviews per month before vs since Tap Rater started, from Google's own review dates (works for every stand type). */
export function summarizeGrowth(rows: { created: string; stars: number | null }[], startedAt: string | null, now = Date.now()): Omit<ReviewGrowth, "multiLink"> {
  const months = new Map<string, { reviews: number; stars: number; rated: number }>();
  for (let i = 23; i >= 0; i--) { const d = new Date(now); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - i); months.set(d.toISOString().slice(0, 7), { reviews: 0, stars: 0, rated: 0 }); }
  for (const row of rows) { const m = months.get(row.created.slice(0, 7)); if (!m) continue; m.reviews++; if (row.stars) { m.stars += row.stars; m.rated++; } }
  const start = startedAt ? Date.parse(startedAt) : NaN;
  let before: ReviewGrowth["before"] = null, after: ReviewGrowth["after"] = null;
  if (Number.isFinite(start)) {
    const inBefore = rows.filter((r) => { const t = Date.parse(r.created); return t >= start - BEFORE_DAYS * DAY && t < start; }).length;
    const afterDays = Math.max(0, (now - start) / DAY);
    const inAfter = rows.filter((r) => Date.parse(r.created) >= start).length;
    before = { reviews: inBefore, perMonth: inBefore / (BEFORE_DAYS / MONTH_DAYS), days: BEFORE_DAYS };
    // Fewer than 14 days since starting is too short to compare fairly.
    after = afterDays >= 14 ? { reviews: inAfter, perMonth: inAfter / (afterDays / MONTH_DAYS), days: Math.round(afterDays) } : null;
  }
  const change = before && after && before.perMonth > 0 ? (after.perMonth - before.perMonth) / before.perMonth : null;
  return { startedAt: Number.isFinite(start) ? new Date(start).toISOString() : null, months: [...months].map(([month, m]) => ({ month, reviews: m.reviews, rating: m.rated ? m.stars / m.rated : null })), before, after, change };
}

export async function reviewGrowth(actor: ReviewActor, businessId: string, sql = liveDb()): Promise<ReviewGrowth> {
  const link = await authorizedLink(actor, businessId, sql);
  const rows = await sql`SELECT data->>'createTime' AS created, array_position(ARRAY['ONE','TWO','THREE','FOUR','FIVE'],data->>'starRating') AS stars
    FROM google_live_reviews WHERE business_id=${businessId} AND nullif(data->>'createTime','')::timestamptz>now()-interval '25 months'` as { created: string; stars: number | null }[];
  const startValue = (link.consent_at || link.initial_import_completed_at || null) as string | Date | null;
  const startedAt = startValue && Number.isFinite(new Date(startValue).getTime()) ? new Date(startValue).toISOString() : null;
  const summary = summarizeGrowth(rows.filter((r) => r.created).map((r) => ({ created: String(r.created), stars: r.stars === null ? null : Number(r.stars) })), startedAt);
  // Multi-Link stands are the only ones whose taps pass through Tap Rater; direct Google stands open Google straight away.
  const [taps] = await sql`SELECT count(*) FILTER (WHERE e.event_type='view')::int AS views,
      count(*) FILTER (WHERE e.event_type='click' AND (e.button_type ILIKE '%google%' OR e.button_type ILIKE '%review%'))::int AS review_clicks,
      count(DISTINCT s.permanent_code)::int AS pages
    FROM hosted_subscriptions s LEFT JOIN hosted_page_events e ON e.code=s.permanent_code AND e.created_at>now()-interval '30 days'
    WHERE s.business_id=${businessId} AND s.customer_id=${link.customer_id} AND s.permanent_code IS NOT NULL`;
  return { ...summary, multiLink: Number(taps?.pages) ? { views30: Number(taps.views), reviewClicks30: Number(taps.review_clicks) } : null };
}
