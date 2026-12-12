import { authorizedLink, liveDb, livePublishingEnabled } from './google-business/live-review-core';
import type { ReviewActor } from './review-workspaces';

/**
 * Reply batch: the 4–5★ review replies drafted and waiting for one location, oldest review first, so the client can read
 * them in one place and post them together. "Waiting" is the same rule as Reviews > "Replies to review".
 * 1–3★ replies are only counted here: they stay one at a time on Reviews.
 */
type Sql = ReturnType<typeof liveDb>;
export type WaitingReply = { id: string; version: number; stars: 4 | 5; name: string; comment: string; draft: string; written: string | null };
/** publish: post to Google. approve: draft-only package, approving keeps it in Tap Rater. off: publishing isn't switched on. */
export type ReplyMode = 'publish' | 'approve' | 'off';
export type ReplySettings = { version: number; style: string; delayMinutes: number; lowStars: boolean };
export type WaitingReplies = { mode: ReplyMode; replies: WaitingReply[]; total: number; lowStars: number; trust: { posted: number } | null; settings: ReplySettings };

const trustAfter = 5;
export function replyMode(link: { reviews_draft_only?: unknown }, publishing = livePublishingEnabled()): ReplyMode {
  return link.reviews_draft_only ? 'approve' : publishing ? 'publish' : 'off';
}
/** Offer automatic 4–5★ replies only where they could be switched on and the client has already posted several by hand. */
export function replyTrust(link: { ai_consent?: unknown; auto_enabled?: unknown }, mode: ReplyMode, posted: number) {
  return mode === 'publish' && link.ai_consent && !link.auto_enabled && posted >= trustAfter ? { posted } : null;
}

export async function waitingReplies(actor: ReviewActor, businessId: string, sql: Sql = liveDb()): Promise<WaitingReplies> {
  const link = await authorizedLink(actor, businessId, sql);
  const [replies, [counts]] = await Promise.all([
    sql`SELECT r.id,r.version,r.data->>'starRating' AS stars,coalesce(r.data->'reviewer'->>'displayName','A Google user') AS name,left(coalesce(r.data->>'comment',''),600) AS comment,r.draft,r.data->>'createTime' AS written
      FROM google_live_reviews r JOIN google_review_links l ON l.business_id=r.business_id
      WHERE r.business_id=${businessId} AND r.data->>'starRating' IN ('FOUR','FIVE') AND NOT r.suspected_spam AND r.publish_state='idle' AND r.scheduled_at IS NULL
        AND r.draft<>'' AND r.approved_version IS DISTINCT FROM r.version AND r.google_edited_at IS NULL AND coalesce(r.data->'reviewReply'->>'comment','')=''
        AND (r.old_reply_requested_at>timestamptz '2026-11-07T16:45:00.000Z' OR nullif(r.data->>'createTime','')::timestamptz>greatest(timestamptz '2026-11-07T16:45:00.000Z',coalesce(l.initial_import_completed_at,l.consent_at,timestamptz '2026-11-07T16:45:00.000Z')))
      ORDER BY nullif(r.data->>'createTime','')::timestamptz NULLS LAST LIMIT 25`,
    sql`SELECT count(*) FILTER (WHERE r.data->>'starRating' IN ('FOUR','FIVE'))::int AS high,count(*) FILTER (WHERE r.data->>'starRating' NOT IN ('FOUR','FIVE'))::int AS low,
        (SELECT count(*)::int FROM google_live_reviews p WHERE p.business_id=${businessId} AND p.data->>'starRating' IN ('FOUR','FIVE') AND p.publish_state='published'
          AND p.attempted_reply=p.data->'reviewReply'->>'comment' AND p.attempted_at>now()-interval '60 days' AND p.auto_attempt_at IS NULL) AS posted
      FROM google_live_reviews r JOIN google_review_links l ON l.business_id=r.business_id
      WHERE r.business_id=${businessId} AND NOT r.suspected_spam AND r.publish_state='idle' AND r.scheduled_at IS NULL
        AND r.draft<>'' AND r.approved_version IS DISTINCT FROM r.version AND r.google_edited_at IS NULL AND coalesce(r.data->'reviewReply'->>'comment','')=''
        AND (r.old_reply_requested_at>timestamptz '2026-11-07T16:45:00.000Z' OR nullif(r.data->>'createTime','')::timestamptz>greatest(timestamptz '2026-11-07T16:45:00.000Z',coalesce(l.initial_import_completed_at,l.consent_at,timestamptz '2026-11-07T16:45:00.000Z')))`,
  ]);
  const mode = replyMode(link);
  return {
    mode, total: Number(counts?.high ?? 0), lowStars: Number(counts?.low ?? 0), trust: replyTrust(link, mode, Number(counts?.posted ?? 0)),
    replies: replies.map((r) => ({ id: String(r.id), version: Number(r.version), stars: r.stars === 'FOUR' ? 4 : 5, name: String(r.name), comment: String(r.comment), draft: String(r.draft), written: r.written ? String(r.written) : null })),
    settings: { version: Number(link.settings_version ?? 1), style: String(link.auto_style || 'friendly'), delayMinutes: Number(link.reply_delay_minutes ?? 5), lowStars: Boolean(link.draft_low_stars) },
  };
}
