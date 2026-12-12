import { actorEmail, authorizedLink, liveDb } from './google-business/live-review-core';
import type { ReviewActor } from './review-workspaces';

/**
 * Google Profile > "Needs you": everything waiting on the client for one location, in one read-only query.
 * Post drafts to approve, posts that failed, AI profile fixes to check and review replies drafted but not sent.
 * Unpublished business info changes come from the page itself (it already has the saved draft).
 * Review replies count the way Reviews > "Replies to review" does: drafts for reviews that arrived after the location was
 * connected, or that the client asked to answer, not drafts left on old imported reviews.
 */
type Sql = ReturnType<typeof liveDb>;
export type WaitingPost = { id: string; summary: string; scheduled_at: string | null; version: number; source: string; post_type: string; auto_approve_at: string | null; photo_url: string | null };
/** First-time setup, in order. Connecting Google is done by the time this page shows. */
export type SetupState = { scanned: boolean; reviewed: boolean; scheduled: boolean; firstPost: boolean };
/** The client approved their last few AI posts without changing them, so offer (never switch on) "posts unless you act within 48 hours". */
export type Trust = { approvedUnchanged: number } | null;
export type NeedsYou = { posts: WaitingPost[]; waitingPosts: number; failedPosts: number; profileFixes: { id: string; title: string }[]; reviewDrafts: number; setup: SetupState; trust: Trust };
/** Issues & Approvals: the same list for every location the client has, only locations with something waiting. */
export type InboxLocation = Omit<NeedsYou, 'setup' | 'trust'> & { businessId: string; name: string };
export type Inbox = { locations: InboxLocation[]; locationCount: number };

/** Unchanged = written by the AI (version 1) and approved once (version 2), with no edit in between. */
export function trustFrom(row: { enabled?: unknown; approval?: unknown; recent?: unknown } | undefined): Trust {
  const recent = Array.isArray(row?.recent) ? row.recent.map(Boolean) : [];
  return row?.enabled && row.approval === 'approve' && recent.length >= 3 && recent.every(Boolean) ? { approvedUnchanged: recent.length } : null;
}

export async function needsYou(actor: ReviewActor, businessId: string, sql: Sql = liveDb()): Promise<NeedsYou> {
  const link = await authorizedLink(actor, businessId, sql);
  const [posts, [counts], fixes, [setup], [agent]] = await Promise.all([
    sql`SELECT id,summary,scheduled_at,version,coalesce(to_jsonb(p)->>'source','manual') AS source,coalesce(to_jsonb(p)->>'post_type','STANDARD') AS post_type,auto_approve_at,photo_url
      FROM google_profile_posts p WHERE business_id=${businessId} AND customer_id=${link.customer_id} AND status='review' ORDER BY scheduled_at NULLS LAST,created_at LIMIT 5`,
    sql`SELECT (SELECT count(*)::int FROM google_profile_posts WHERE business_id=${businessId} AND customer_id=${link.customer_id} AND status='review') AS waiting,
      (SELECT count(*)::int FROM google_profile_posts WHERE business_id=${businessId} AND customer_id=${link.customer_id} AND status='failed') AS failed,
      (SELECT count(*)::int FROM google_live_reviews r JOIN google_review_links l ON l.business_id=r.business_id WHERE r.business_id=${businessId} AND NOT r.suspected_spam AND r.publish_state='idle' AND r.scheduled_at IS NULL
        AND r.draft<>'' AND r.approved_version IS DISTINCT FROM r.version AND r.google_edited_at IS NULL AND coalesce(r.data->'reviewReply'->>'comment','')=''
        AND (r.old_reply_requested_at>timestamptz '2026-11-07T16:45:00.000Z' OR nullif(r.data->>'createTime','')::timestamptz>greatest(timestamptz '2026-11-07T16:45:00.000Z',coalesce(l.initial_import_completed_at,l.consent_at,timestamptz '2026-11-07T16:45:00.000Z')))) AS review_drafts`,
    sql`SELECT i.id,i.finding->>'title' AS title FROM local_issues i JOIN local_issue_drafts d ON d.issue_id=i.id AND d.fingerprint=i.fingerprint
      WHERE i.business_id=${businessId} AND i.customer_id=${link.customer_id} AND i.parent=${link.parent} AND i.google_subject=${link.google_subject}
        AND i.active AND i.finding->>'kind'='profile' AND d.status='draft' AND d.approved_at IS NULL ORDER BY i.updated_at DESC LIMIT 5`,
    sql`SELECT EXISTS(SELECT 1 FROM location_post_briefs WHERE business_id=${businessId} AND customer_id=${link.customer_id} AND scan_status='ready') AS scanned,
      EXISTS(SELECT 1 FROM location_post_briefs WHERE business_id=${businessId} AND customer_id=${link.customer_id} AND reviewed_at IS NOT NULL) AS reviewed,
      EXISTS(SELECT 1 FROM location_post_agents WHERE business_id=${businessId} AND customer_id=${link.customer_id} AND enabled) AS scheduled,
      EXISTS(SELECT 1 FROM google_profile_posts WHERE business_id=${businessId} AND customer_id=${link.customer_id} AND status IN ('scheduled','publishing','published')) AS first_post`,
    sql`SELECT a.enabled,a.approval,(SELECT array_agg(t.ok) FROM (SELECT (q.status IN ('scheduled','publishing','published') AND q.version=2) AS ok FROM google_profile_posts q
        WHERE q.business_id=a.business_id AND q.customer_id=a.customer_id AND q.source='agent' AND q.status IN ('scheduled','publishing','published','skipped') ORDER BY q.updated_at DESC LIMIT 5) t) AS recent
      FROM location_post_agents a WHERE a.business_id=${businessId} AND a.customer_id=${link.customer_id}`.catch(() => []),
  ]);
  return {
    posts: posts as WaitingPost[], waitingPosts: Number(counts?.waiting ?? 0), failedPosts: Number(counts?.failed ?? 0),
    profileFixes: fixes.map((f) => ({ id: String(f.id), title: String(f.title || 'Profile improvement') })), reviewDrafts: Number(counts?.review_drafts ?? 0),
    setup: { scanned: Boolean(setup?.scanned), reviewed: Boolean(setup?.reviewed), scheduled: Boolean(setup?.scheduled), firstPost: Boolean(setup?.first_post) },
    trust: trustFrom(agent),
  };
}

const perLocation = 10;
/** Every location the signed-in client can manage, in a fixed number of queries (not one round trip per location). */
export async function needsYouAll(actor: ReviewActor, sql: Sql = liveDb()): Promise<Inbox> {
  if (actor.kind !== 'customer') return { locations: [], locationCount: 0 };
  const links = await sql`SELECT l.business_id,b.business_name,l.customer_id,l.parent,l.google_subject FROM google_review_links l JOIN businesses b ON b.id=l.business_id
    JOIN customers c ON c.id=b.customer_id JOIN google_business_connections g ON g.owner=l.owner AND g.google_subject=l.google_subject
    WHERE b.customer_id=l.customer_id AND c.account_status='active' AND marketing_location_allowed(b.id) AND lower(c.email)=${actorEmail(actor)} ORDER BY b.business_name LIMIT 200`;
  if (!links.length) return { locations: [], locationCount: 0 };
  const ids = links.map((l) => String(l.business_id));
  const [posts, failed, reviews, fixes] = await Promise.all([
    sql`SELECT business_id,customer_id,id,summary,scheduled_at,version,coalesce(to_jsonb(p)->>'source','manual') AS source,coalesce(to_jsonb(p)->>'post_type','STANDARD') AS post_type,auto_approve_at,photo_url
      FROM google_profile_posts p WHERE business_id=ANY(${ids}::uuid[]) AND status='review' ORDER BY scheduled_at NULLS LAST,created_at LIMIT 1000`,
    sql`SELECT business_id,customer_id,count(*)::int AS n FROM google_profile_posts WHERE business_id=ANY(${ids}::uuid[]) AND status='failed' GROUP BY business_id,customer_id`,
    sql`SELECT r.business_id,count(*)::int AS n FROM google_live_reviews r JOIN google_review_links l ON l.business_id=r.business_id WHERE r.business_id=ANY(${ids}::uuid[]) AND NOT r.suspected_spam AND r.publish_state='idle' AND r.scheduled_at IS NULL
      AND r.draft<>'' AND r.approved_version IS DISTINCT FROM r.version AND r.google_edited_at IS NULL AND coalesce(r.data->'reviewReply'->>'comment','')=''
      AND (r.old_reply_requested_at>timestamptz '2026-11-07T16:45:00.000Z' OR nullif(r.data->>'createTime','')::timestamptz>greatest(timestamptz '2026-11-07T16:45:00.000Z',coalesce(l.initial_import_completed_at,l.consent_at,timestamptz '2026-11-07T16:45:00.000Z'))) GROUP BY r.business_id`,
    sql`SELECT i.business_id,i.customer_id,i.parent,i.google_subject,i.id,i.finding->>'title' AS title FROM local_issues i JOIN local_issue_drafts d ON d.issue_id=i.id AND d.fingerprint=i.fingerprint
      WHERE i.business_id=ANY(${ids}::uuid[]) AND i.active AND i.finding->>'kind'='profile' AND d.status='draft' AND d.approved_at IS NULL ORDER BY i.updated_at DESC LIMIT 1000`,
  ]);
  const mine = (row: Record<string, unknown>, link: Record<string, unknown>) => String(row.business_id) === String(link.business_id) && String(row.customer_id) === String(link.customer_id);
  const locations = links.map((link): InboxLocation => {
    const waiting = posts.filter((p) => mine(p, link));
    const profileFixes = fixes.filter((i) => mine(i, link) && i.parent === link.parent && i.google_subject === link.google_subject).slice(0, 5)
      .map((f) => ({ id: String(f.id), title: String(f.title || 'Profile improvement') }));
    return {
      businessId: String(link.business_id), name: String(link.business_name || 'Location'),
      posts: waiting.slice(0, perLocation).map(({ business_id: _b, customer_id: _c, ...p }) => p as WaitingPost), waitingPosts: waiting.length,
      failedPosts: Number(failed.find((r) => mine(r, link))?.n ?? 0), profileFixes,
      reviewDrafts: Number(reviews.find((r) => String(r.business_id) === String(link.business_id))?.n ?? 0),
    };
  }).filter((l) => l.waitingPosts + l.failedPosts + l.profileFixes.length + l.reviewDrafts > 0);
  return { locations, locationCount: links.length };
}
