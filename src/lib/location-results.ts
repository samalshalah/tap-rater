import { authorizedLink, liveDb } from './google-business/live-review-core';
import type { ReviewActor } from './review-workspaces';

/**
 * Reports > "What was done for you": the work that reached Google for one location over the Reports period (7 days to 12 months).
 * Only things confirmed on Google count: published posts, review replies Google shows, photos Google accepted.
 * Google's own numbers (views, calls…) are already on the Reports page below this, so they aren't repeated here.
 */
type Sql = ReturnType<typeof liveDb>;
/** The Reports period picker's choices; anything else falls back to 28 days. */
const reportPeriods = [7, 28, 90, 180, 365] as const;
export const reportDays = (value: unknown) => { const days = Number(value); return (reportPeriods as readonly number[]).includes(days) ? days : 28; };
export type WorkDone = { days: number; aiPosts: number; yourPosts: number; replies: number; photos: number };

export async function workDone(actor: ReviewActor, businessId: string, sql: Sql = liveDb(), days = 28): Promise<WorkDone> {
  const link = await authorizedLink(actor, businessId, sql);
  const [row] = await sql`SELECT
      (SELECT count(*)::int FROM google_profile_posts p WHERE p.business_id=${businessId} AND p.customer_id=${link.customer_id} AND p.status='published'
        AND p.published_at>now()-make_interval(days => ${days}) AND coalesce(to_jsonb(p)->>'source','manual')='agent') AS ai_posts,
      (SELECT count(*)::int FROM google_profile_posts p WHERE p.business_id=${businessId} AND p.customer_id=${link.customer_id} AND p.status='published'
        AND p.published_at>now()-make_interval(days => ${days}) AND coalesce(to_jsonb(p)->>'source','manual')<>'agent') AS your_posts,
      (SELECT count(*)::int FROM google_live_reviews r WHERE r.business_id=${businessId} AND r.publish_state='published'
        AND r.attempted_reply=r.data->'reviewReply'->>'comment' AND r.attempted_at>now()-make_interval(days => ${days})) AS replies,
      (SELECT count(*)::int FROM google_profile_photos f WHERE f.business_id=${businessId} AND f.customer_id=${link.customer_id} AND f.status='published'
        AND f.updated_at>now()-make_interval(days => ${days})) AS photos`;
  return { days, aiPosts: Number(row?.ai_posts ?? 0), yourPosts: Number(row?.your_posts ?? 0), replies: Number(row?.replies ?? 0), photos: Number(row?.photos ?? 0) };
}
