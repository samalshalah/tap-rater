import { authorizedLink, liveDb } from './google-business/live-review-core';
import type { ReviewActor } from './review-workspaces';

/**
 * Google Profile > "Needs you": everything waiting on the client for one location, in one read-only query.
 * Post drafts to approve, posts that failed, AI profile fixes to check and review replies drafted but not sent.
 * Unpublished business info changes come from the page itself (it already has the saved draft).
 */
type Sql = ReturnType<typeof liveDb>;
export type WaitingPost = { id: string; summary: string; scheduled_at: string | null; version: number; source: string; post_type: string; auto_approve_at: string | null };
/** First-time setup, in order. Connecting Google is done by the time this page shows. */
export type SetupState = { scanned: boolean; reviewed: boolean; scheduled: boolean; firstPost: boolean };
export type NeedsYou = { posts: WaitingPost[]; waitingPosts: number; failedPosts: number; profileFixes: { id: string; title: string }[]; reviewDrafts: number; setup: SetupState };

export async function needsYou(actor: ReviewActor, businessId: string, sql: Sql = liveDb()): Promise<NeedsYou> {
  const link = await authorizedLink(actor, businessId, sql);
  const [posts, [counts], fixes, [setup]] = await Promise.all([
    sql`SELECT id,summary,scheduled_at,version,coalesce(to_jsonb(p)->>'source','manual') AS source,coalesce(to_jsonb(p)->>'post_type','STANDARD') AS post_type,auto_approve_at
      FROM google_profile_posts p WHERE business_id=${businessId} AND customer_id=${link.customer_id} AND status='review' ORDER BY scheduled_at NULLS LAST,created_at LIMIT 5`,
    sql`SELECT (SELECT count(*)::int FROM google_profile_posts WHERE business_id=${businessId} AND customer_id=${link.customer_id} AND status='review') AS waiting,
      (SELECT count(*)::int FROM google_profile_posts WHERE business_id=${businessId} AND customer_id=${link.customer_id} AND status='failed') AS failed,
      (SELECT count(*)::int FROM google_live_reviews r WHERE r.business_id=${businessId} AND NOT r.suspected_spam AND r.publish_state='idle' AND r.scheduled_at IS NULL
        AND r.draft<>'' AND r.approved_version IS DISTINCT FROM r.version AND r.google_edited_at IS NULL AND coalesce(r.data->'reviewReply'->>'comment','')='') AS review_drafts`,
    sql`SELECT i.id,i.finding->>'title' AS title FROM local_issues i JOIN local_issue_drafts d ON d.issue_id=i.id AND d.fingerprint=i.fingerprint
      WHERE i.business_id=${businessId} AND i.customer_id=${link.customer_id} AND i.parent=${link.parent} AND i.google_subject=${link.google_subject}
        AND i.active AND i.finding->>'kind'='profile' AND d.status='draft' AND d.approved_at IS NULL ORDER BY i.updated_at DESC LIMIT 5`,
    sql`SELECT EXISTS(SELECT 1 FROM location_post_briefs WHERE business_id=${businessId} AND customer_id=${link.customer_id} AND scan_status='ready') AS scanned,
      EXISTS(SELECT 1 FROM location_post_briefs WHERE business_id=${businessId} AND customer_id=${link.customer_id} AND reviewed_at IS NOT NULL) AS reviewed,
      EXISTS(SELECT 1 FROM location_post_agents WHERE business_id=${businessId} AND customer_id=${link.customer_id} AND enabled) AS scheduled,
      EXISTS(SELECT 1 FROM google_profile_posts WHERE business_id=${businessId} AND customer_id=${link.customer_id} AND status IN ('scheduled','publishing','published')) AS first_post`,
  ]);
  return {
    posts: posts as WaitingPost[], waitingPosts: Number(counts?.waiting ?? 0), failedPosts: Number(counts?.failed ?? 0),
    profileFixes: fixes.map((f) => ({ id: String(f.id), title: String(f.title || 'Profile improvement') })), reviewDrafts: Number(counts?.review_drafts ?? 0),
    setup: { scanned: Boolean(setup?.scanned), reviewed: Boolean(setup?.reviewed), scheduled: Boolean(setup?.scheduled), firstPost: Boolean(setup?.first_post) },
  };
}
