import { randomUUID } from "node:crypto";
import { MIN_REPLY_AGE_MINUTES } from './review-publish-issues';
import { neon } from "@neondatabase/serverless";
import { createGoogleBusinessClient, type GoogleReview } from "./client";
import { googleAccessToken } from "./connection";
import type { ReviewActor } from "../review-workspaces";


export const livePublishingEnabled = () => process.env.GOOGLE_REVIEWS_PUBLISHING_ENABLED === "true";

export const liveDb = () => neon(process.env.DATABASE_URL || process.env.NEON_DATABASE_URL!);

export class LiveReviewError extends Error { constructor(message:string,public status=409){super(message);} }

export class ReviewAiWaitError extends LiveReviewError {
 constructor(public reason:'hourly'|'monthly'){super(reason==='monthly'?'Monthly AI allowance exhausted. Drafts wait until the monthly allowance resets or access is updated.':'Draft generation is queued until the hourly AI limit or cooldown resets.',429);}
}

export const actorEmail=(a:ReviewActor)=>a.kind==='customer'?a.email.trim().toLowerCase():'';

export const stars:Record<string,number>={ONE:1,TWO:2,THREE:3,FOUR:4,FIVE:5};

export const reviewStars=(r:GoogleReview)=>stars[r.starRating] || 0;

export type LiveClient = ReturnType<typeof createGoogleBusinessClient>;

export const clientFor = async(owner:string)=>createGoogleBusinessClient(await googleAccessToken(owner));

export async function authorizedLink(actor:ReviewActor,businessId:string,sql=liveDb()) {
 const rows=await sql`SELECT l.*, b.business_name, review_service_pause_allowed(b.customer_id) AS reviews_pause_available, EXISTS(SELECT 1 FROM reviews_draft_only_customers policy WHERE policy.customer_id=b.customer_id) AS reviews_draft_only FROM google_review_links l JOIN businesses b ON b.id=l.business_id
 JOIN customers c ON c.id=b.customer_id JOIN google_business_connections g ON g.owner=l.owner AND g.google_subject=l.google_subject
 WHERE b.id=${businessId} AND b.customer_id=l.customer_id AND c.account_status='active'
 AND marketing_location_allowed(b.id) AND (${actor.kind==='admin'} OR lower(c.email)=${actorEmail(actor)})`;
 if(!rows[0])throw new LiveReviewError('Business connection is unavailable. Ask Tap Rater to check the connection and business assignment.',404);
 return rows[0];
}

export async function assertReviewServiceStillRunning(link:{reviews_pause_available?:boolean;business_id?:unknown;settings_version?:unknown},sql=liveDb()){
 if(!link.reviews_pause_available)return;
 const [current]=await sql`SELECT enabled,service_paused,settings_version FROM google_review_links WHERE business_id=${String(link.business_id)}`;
 if(!current?.enabled||current.service_paused||Number(current.settings_version)!==Number(link.settings_version))
  throw new LiveReviewError('Service was paused or its settings changed. This draft was not saved.');
}

export async function loadLiveReview(actor:ReviewActor,id:string,sql=liveDb()){
 const rows=await sql`SELECT * FROM google_live_reviews WHERE id=${id} AND fetched_at>now()-interval '30 days'`;
 if(!rows[0])throw new LiveReviewError('Review is unavailable. Sync Google reviews again.',404);
 const review=rows[0],link=await authorizedLink(actor,String(review.business_id),sql);
 if(!link.enabled)throw new LiveReviewError('Google review access is stopped.');
 return {review,link};
}

export async function reserveAi(businessId:string,sql=liveDb()){
 const rows=await sql`SELECT ${businessId}::uuid AS business_id WHERE reserve_review_ai_hour(${businessId}::uuid)`;
 if(!rows.length)throw new ReviewAiWaitError('hourly');
 const [allowance]=await sql`SELECT reserve_marketing_units(${businessId}::uuid,'ai',1,${randomUUID()}) AS allowed`;
 if(!allowance?.allowed)throw new ReviewAiWaitError('monthly');
}

export function isAutomaticCandidate(data:GoogleReview,draft:string,link:{auto_four:boolean;auto_five:boolean;consent_at:unknown}){
 const rating=reviewStars(data);
 return !draft.trim() && !data.reviewReply?.comment && ((rating===4&&link.auto_four)||(rating===5&&link.auto_five))
 && Boolean(data.createTime) && new Date(data.createTime!).getTime()>new Date(String(link.consent_at)).getTime();
}

export function assertReviewNotSpam(review:{suspected_spam?:boolean}){
 if(review.suspected_spam)throw new LiveReviewError('This review is marked as suspected spam. Remove the flag before preparing or approving a reply.',409);
}

export function scheduledReplyEligible(review:any,link:any,now=Date.now()):boolean {
 const rating=reviewStars(review.data);
 return Boolean(link.enabled&&link.auto_enabled&&link.ai_consent&&!review.suspected_spam&&!review.auto_schedule_cancelled
 && !review.data.reviewReply?.comment && ((rating===4&&link.auto_four)||(rating===5&&link.auto_five))
 && review.scheduled_at && new Date(review.scheduled_at).getTime()<=now
 && Number(review.scheduled_version)===Number(review.version)
 && link.consent_at && new Date(review.schedule_consent_at).getTime()===new Date(link.consent_at).getTime()
 && (review.old_reply_requested_at || isAutomaticCandidate(review.data,'',link)));
}

export async function scheduleSavedReply(id:string,version:number,sql=liveDb()){
 await sql`UPDATE google_live_reviews r SET scheduled_at=greatest(CASE WHEN r.old_reply_requested_at IS NOT NULL THEN greatest(now(),r.draft_generated_at+l.reply_delay_minutes*interval '1 minute') WHEN l.reply_delay_minutes=20 THEN greatest(now(),r.created_at+interval '20 minutes') ELSE now()+l.reply_delay_minutes*interval '1 minute' END,
  coalesce(NULLIF(r.data->>'createTime','')::timestamptz,r.created_at)+${MIN_REPLY_AGE_MINUTES}*interval '1 minute'),scheduled_version=r.version,schedule_consent_at=l.consent_at,schedule_failures=0
 FROM google_review_links l WHERE r.id=${id} AND r.version=${version} AND r.approved_version IS NULL AND r.business_id=l.business_id AND l.enabled AND l.ai_consent AND l.auto_enabled
 AND NOT EXISTS(SELECT 1 FROM reviews_draft_only_customers policy WHERE policy.customer_id=l.customer_id)
 AND NOT r.auto_schedule_cancelled AND r.draft<>'' AND r.draft_generated_at IS NOT NULL AND NOT r.suspected_spam AND r.publish_state='idle' AND r.scheduled_at IS NULL
 AND coalesce(r.data->'reviewReply'->>'comment','')='' AND ((r.data->>'starRating'='FOUR' AND l.auto_four) OR (r.data->>'starRating'='FIVE' AND l.auto_five))
 AND (r.old_reply_requested_at IS NOT NULL OR NULLIF(r.data->>'createTime','')::timestamptz>l.consent_at)`;
}

const DRAFT_ONLY_BLOCK='This package includes imports and drafts only.%';
/**
 * Queues autopilot drafts that could not be scheduled when they were written, for example while the account was
 * drafts-only or autopilot was off. Uses the same rules as scheduleSavedReply. Drafts that failed to post for any
 * other reason stay unscheduled, so a real Google error is never retried in a loop.
 */
export async function scheduleStrandedReplies(sql=liveDb(),limit=200){
 return sql`UPDATE google_live_reviews r SET scheduled_at=greatest(CASE WHEN r.old_reply_requested_at IS NOT NULL THEN greatest(now(),r.draft_generated_at+l.reply_delay_minutes*interval '1 minute') WHEN l.reply_delay_minutes=20 THEN greatest(now(),r.created_at+interval '20 minutes') ELSE now()+l.reply_delay_minutes*interval '1 minute' END,
  coalesce(NULLIF(r.data->>'createTime','')::timestamptz,r.created_at)+${MIN_REPLY_AGE_MINUTES}*interval '1 minute'),scheduled_version=r.version,schedule_consent_at=l.consent_at,schedule_failures=0,last_publish_error=NULL
 FROM google_review_links l WHERE r.id IN (
  SELECT s.id FROM google_live_reviews s WHERE s.scheduled_at IS NULL AND s.publish_state='idle' AND s.draft<>'' AND s.draft_generated_at IS NOT NULL
   AND s.approved_version IS NULL AND NOT s.auto_schedule_cancelled AND NOT s.suspected_spam AND s.data->>'starRating' IN ('FOUR','FIVE')
   AND (s.last_publish_error IS NULL OR s.last_publish_error LIKE ${DRAFT_ONLY_BLOCK})
  ORDER BY s.draft_generated_at LIMIT ${limit})
 AND r.business_id=l.business_id AND l.enabled AND l.ai_consent AND l.auto_enabled AND l.reconnected_to IS NULL
 AND NOT EXISTS(SELECT 1 FROM reviews_draft_only_customers policy WHERE policy.customer_id=l.customer_id)
 AND r.scheduled_at IS NULL AND r.publish_state='idle' AND coalesce(r.data->'reviewReply'->>'comment','')=''
 AND ((r.data->>'starRating'='FOUR' AND l.auto_four) OR (r.data->>'starRating'='FIVE' AND l.auto_five))
 AND (r.old_reply_requested_at IS NOT NULL OR NULLIF(r.data->>'createTime','')::timestamptz>l.consent_at)
 RETURNING r.id`;
}

export async function queueHistoricalPositives(businessId:string,sql=liveDb()){
 await sql`UPDATE google_live_reviews r SET old_reply_requested_at=now() FROM google_review_links l
 WHERE r.business_id=${businessId} AND l.business_id=r.business_id AND l.enabled AND l.ai_consent
 AND NOT r.auto_schedule_cancelled AND NOT r.suspected_spam AND r.old_reply_requested_at IS NULL AND r.scheduled_at IS NULL AND r.draft='' AND r.draft_generated_at IS NULL AND r.approved_version IS NULL AND r.publish_state='idle'
 AND r.fetched_at>now()-interval '30 days' AND coalesce(r.data->'reviewReply'->>'comment','')='' AND NULLIF(r.data->>'createTime','')::timestamptz<=coalesce(l.consent_at,now())
 AND ((l.auto_enabled AND ((r.data->>'starRating'='FOUR' AND l.auto_four) OR (r.data->>'starRating'='FIVE' AND l.auto_five))) OR (l.draft_low_stars AND r.data->>'starRating' IN ('ONE','TWO','THREE')))`;
}
