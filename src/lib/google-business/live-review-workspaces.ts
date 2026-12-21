import { randomUUID } from "node:crypto";
import { GOOGLE_STILL_CHECKING, REPLY_REFUSED_BY_GOOGLE } from './review-publish-issues';
import { z } from "zod";
import type { ReviewActor } from "../review-workspaces";
import { GoogleBusinessError } from "./client";
import { reviewPollMinutes } from "./review-poll";
import { registerAccountAlerts } from "./review-alert-registration";
import { livePublishingEnabled, liveDb, LiveReviewError, ReviewAiWaitError, actorEmail, reviewStars, clientFor, authorizedLink } from "./live-review-core";

const reviewFilterKeys=['all','tasks','unanswered','processing','queued','drafts','approved','attention','replied','spam'] as const;
type ReviewFilterKey=typeof reviewFilterKeys[number];
function safeReviewFilter(value:string|undefined):ReviewFilterKey{if(value==='queued')return 'processing';return reviewFilterKeys.includes(value as ReviewFilterKey)?value as ReviewFilterKey:'all';}

/** Customer-friendly sync error that keeps the cause, e.g. "... (Google quota 429)." Admin alerts read the status from it. */
export function reviewSyncErrorMessage(error: unknown) {
  if (!(error instanceof GoogleBusinessError)) return "Sync failed. Reconnect Google or check API access and quota.";
  const reason = {
    quota: "Google is limiting requests for now. Tap Rater retries automatically.",
    reconnect: "Google sign-in expired. Reconnect Google.",
    access_denied: "Google denied access. Check that this Google account still manages the location.",
    not_found: "Google could not find this location. Reconnect Google.",
    unavailable: "Google was temporarily unavailable. Tap Rater retries automatically.",
    invalid_response: "Google returned an unexpected response. Tap Rater retries automatically."
  }[error.code];
  return `Sync failed. ${reason} (Google ${error.code} ${error.status})`;
}

export async function listLiveWorkspaces(actor:ReviewActor,sql=liveDb(),locationIds:string[]|null=null,filterValue='all') {
 const filter=safeReviewFilter(filterValue);
 const links=await sql`SELECT l.business_id,l.owner,l.title,l.enabled,l.synced_at,l.next_page,l.last_error,l.ai_consent,l.auto_enabled,l.auto_four,l.auto_five,l.auto_style,l.draft_low_stars,l.reply_delay_minutes,l.settings_version,l.draft_error,l.draft_checked_at,l.draft_due_at,l.consent_at,l.initial_import_completed_at,
 b.business_name, l.review_total, EXISTS(SELECT 1 FROM reviews_draft_only_customers policy WHERE policy.customer_id=b.customer_id) AS reviews_draft_only,
 (l.initial_import_completed_at IS NOT NULL OR (l.synced_at IS NOT NULL AND l.next_page IS NULL) OR
  (l.review_total IS NOT NULL AND (SELECT count(*) FROM google_live_reviews r WHERE r.business_id=l.business_id)>=l.review_total)) AS initial_import_completed,
 (l.next_page IS NOT NULL OR l.sync_lock_until>now()) AS sync_in_progress,
 (SELECT count(*)::int FROM google_live_reviews r WHERE r.business_id=l.business_id) AS saved_count,
 (SELECT count(*)::int FROM google_live_reviews r WHERE r.business_id=l.business_id AND (l.sync_run IS NULL OR r.seen_run=l.sync_run)) AS imported_count, (g.owner IS NOT NULL) AS connected,
 (SELECT coalesce((SELECT m.ai_monthly_limit_override FROM marketing_location_access m WHERE m.business_id=b.id AND m.customer_id=b.customer_id AND m.enabled),a.ai_monthly_limit) FROM customer_marketing_access a WHERE a.customer_id=b.customer_id) AS ai_monthly_limit,
 (SELECT coalesce(sum(units),0) FROM marketing_usage_reservations WHERE business_id=b.id AND service='ai' AND month=date_trunc('month',now() AT TIME ZONE 'America/New_York')::date) AS ai_monthly_used FROM google_review_links l JOIN businesses b ON b.id=l.business_id JOIN customers c ON c.id=b.customer_id
 LEFT JOIN google_business_connections g ON g.owner=l.owner AND g.google_subject=l.google_subject
 WHERE b.customer_id=l.customer_id AND c.account_status='active' AND marketing_location_allowed(b.id) AND (${actor.kind==='admin'} OR lower(c.email)=${actorEmail(actor)}) AND (${locationIds===null} OR l.business_id=ANY(${locationIds ?? []}::uuid[])) ORDER BY b.business_name`;
 // One bounded batch replaces a network round trip for every authorized location.
 if(!links.length)return [];
 const counts=await sql`WITH classified AS (
  SELECT r.business_id,coalesce(r.old_reply_requested_at>timestamptz '2026-11-07T16:45:00.000Z' OR nullif(r.data->>'createTime','')::timestamptz>greatest(timestamptz '2026-11-07T16:45:00.000Z',coalesce(l.initial_import_completed_at,l.consent_at,timestamptz '2026-11-07T16:45:00.000Z')),false) AS current_task,CASE
   WHEN r.suspected_spam THEN 'spam'
   WHEN coalesce(r.data->'reviewReply'->>'comment','')<>'' OR r.publish_state='published' THEN 'replied'
   WHEN r.publish_state IN ('publishing','uncertain') THEN 'processing'
   WHEN r.publish_state='idle' AND r.scheduled_at IS NOT NULL THEN 'processing'
   WHEN r.google_edited_at IS NOT NULL AND r.publish_state='idle' THEN 'edited'
   WHEN r.publish_state='idle' AND r.scheduled_at IS NULL AND r.draft<>'' AND r.approved_version=r.version THEN 'approved'
   WHEN r.publish_state='idle' AND r.scheduled_at IS NULL AND r.draft<>'' AND r.approved_version IS DISTINCT FROM r.version THEN 'drafts'
   WHEN r.publish_state='idle' AND r.draft='' AND r.scheduled_at IS NULL AND NOT r.auto_schedule_cancelled AND l.enabled AND l.ai_consent AND g.owner IS NOT NULL AND (r.old_reply_requested_at IS NOT NULL OR r.auto_attempt_at IS NOT NULL OR (l.auto_enabled AND ((r.data->>'starRating'='FOUR' AND l.auto_four) OR (r.data->>'starRating'='FIVE' AND l.auto_five)) AND nullif(r.data->>'createTime','')::timestamptz>coalesce(l.consent_at,now()-interval '1 day'))) THEN 'processing'
   ELSE 'unanswered' END AS status
  FROM google_live_reviews r JOIN google_review_links l ON l.business_id=r.business_id
  LEFT JOIN google_business_connections g ON g.owner=l.owner AND g.google_subject=l.google_subject
  WHERE r.business_id=ANY(${links.map(link=>link.business_id)}::uuid[])
 ) SELECT business_id,count(*)::int AS total_count,count(*) FILTER(WHERE status='unanswered')::int AS unanswered,
  count(*) FILTER(WHERE status='processing')::int AS processing,count(*) FILTER(WHERE status='queued')::int AS queued,count(*) FILTER(WHERE status='drafts')::int AS drafts,
  count(*) FILTER(WHERE status='drafts' AND current_task)::int AS tasks,
  count(*) FILTER(WHERE status='approved')::int AS approved,count(*) FILTER(WHERE status='attention')::int AS attention,
  count(*) FILTER(WHERE status='replied')::int AS replied,count(*) FILTER(WHERE status='spam')::int AS spam
 FROM classified GROUP BY business_id`;
 const countsByBusiness=new Map(counts.map(row=>[String(row.business_id),row]));
 const rows=await sql`SELECT locations.business_id, page.*
 FROM unnest(${links.map(link=>link.business_id)}::uuid[]) AS locations(business_id)
 CROSS JOIN LATERAL (
  SELECT * FROM (
   SELECT r.id,r.data,r.draft,r.version,r.publish_state,r.attempted_at,r.approved_version,r.suspected_spam,r.scheduled_at,r.policy_check,r.old_reply_requested_at,r.auto_attempt_at,r.auto_schedule_cancelled,r.draft_generated_at,r.google_edited_at,CASE WHEN r.last_publish_error=${GOOGLE_STILL_CHECKING} THEN 'waiting' WHEN r.last_publish_error=${REPLY_REFUSED_BY_GOOGLE} THEN 'refused' END AS publish_issue,coalesce(r.old_reply_requested_at>timestamptz '2026-11-07T16:45:00.000Z' OR nullif(r.data->>'createTime','')::timestamptz>greatest(timestamptz '2026-11-07T16:45:00.000Z',coalesce(l.initial_import_completed_at,l.consent_at,timestamptz '2026-11-07T16:45:00.000Z')),false) AS current_task,
    CASE WHEN suspected_spam THEN 'spam'
     WHEN coalesce(data->'reviewReply'->>'comment','')<>'' OR publish_state='published' THEN 'replied'
     WHEN publish_state IN ('publishing','uncertain') THEN 'processing'
     WHEN publish_state='idle' AND scheduled_at IS NOT NULL THEN 'processing'
     WHEN google_edited_at IS NOT NULL AND publish_state='idle' THEN 'edited'
     WHEN publish_state='idle' AND scheduled_at IS NULL AND draft<>'' AND approved_version=version THEN 'approved'
     WHEN publish_state='idle' AND scheduled_at IS NULL AND draft<>'' AND approved_version IS DISTINCT FROM version THEN 'drafts'
     WHEN publish_state='idle' AND draft='' AND scheduled_at IS NULL AND NOT auto_schedule_cancelled AND EXISTS(SELECT 1 FROM google_review_links l LEFT JOIN google_business_connections g ON g.owner=l.owner AND g.google_subject=l.google_subject WHERE l.business_id=r.business_id AND l.enabled AND l.ai_consent AND g.owner IS NOT NULL AND (old_reply_requested_at IS NOT NULL OR auto_attempt_at IS NOT NULL OR (l.auto_enabled AND ((data->>'starRating'='FOUR' AND l.auto_four) OR (data->>'starRating'='FIVE' AND l.auto_five)) AND nullif(data->>'createTime','')::timestamptz>coalesce(l.consent_at,now()-interval '1 day')))) THEN 'processing'
     ELSE 'unanswered' END AS review_status
   FROM google_live_reviews r JOIN google_review_links l ON l.business_id=r.business_id WHERE r.business_id=locations.business_id
  ) classified WHERE (${filter}='all' OR (${filter}='tasks' AND review_status='drafts' AND current_task) OR review_status=${filter})
  ORDER BY data->>'updateTime' DESC NULLS LAST,id LIMIT 101
  ) page ORDER BY locations.business_id,page.data->>'updateTime' DESC NULLS LAST,page.id`;
 const grouped=new Map<string,typeof rows>();
 for(const {business_id,...review} of rows){
  const reviews=grouped.get(business_id) || [];
  reviews.push(review);grouped.set(business_id,reviews);
 }
 return links.map(link=>{
  const reviews=grouped.get(link.business_id) || [];
  const totals=countsByBusiness.get(link.business_id);
  const review_counts={all:Number(totals?.total_count||0),tasks:Number(totals?.tasks||0),unanswered:Number(totals?.unanswered||0),processing:Number(totals?.processing||0),queued:Number(totals?.queued||0),drafts:Number(totals?.drafts||0),approved:Number(totals?.approved||0),attention:Number(totals?.attention||0),replied:Number(totals?.replied||0),spam:Number(totals?.spam||0)};
  return {...link,review_counts,draft_error:link.draft_error&&link.ai_monthly_limit!=null&&Number(link.ai_monthly_used)>=Number(link.ai_monthly_limit)?new ReviewAiWaitError('monthly').message:link.draft_error,reviews:reviews.slice(0,100),moreReviews:reviews.length>100};
 });
}

export async function liveReviewPage(actor:ReviewActor,businessId:string,offset:number,sql=liveDb(),filterValue='all'){
 const filter=safeReviewFilter(filterValue);
 await authorizedLink(actor,businessId,sql);
 const rows=await sql`SELECT * FROM (
  SELECT r.id,r.data,r.draft,r.version,r.publish_state,r.attempted_at,r.approved_version,r.suspected_spam,r.scheduled_at,r.policy_check,r.old_reply_requested_at,r.auto_attempt_at,r.auto_schedule_cancelled,r.draft_generated_at,r.google_edited_at,CASE WHEN r.last_publish_error=${GOOGLE_STILL_CHECKING} THEN 'waiting' WHEN r.last_publish_error=${REPLY_REFUSED_BY_GOOGLE} THEN 'refused' END AS publish_issue,coalesce(r.old_reply_requested_at>timestamptz '2026-11-07T16:45:00.000Z' OR nullif(r.data->>'createTime','')::timestamptz>greatest(timestamptz '2026-11-07T16:45:00.000Z',coalesce(l.initial_import_completed_at,l.consent_at,timestamptz '2026-11-07T16:45:00.000Z')),false) AS current_task,
   CASE WHEN suspected_spam THEN 'spam'
    WHEN coalesce(data->'reviewReply'->>'comment','')<>'' OR publish_state='published' THEN 'replied'
    WHEN publish_state IN ('publishing','uncertain') THEN 'processing'
    WHEN publish_state='idle' AND scheduled_at IS NOT NULL THEN 'processing'
    WHEN google_edited_at IS NOT NULL AND publish_state='idle' THEN 'edited'
    WHEN publish_state='idle' AND scheduled_at IS NULL AND draft<>'' AND approved_version=version THEN 'approved'
    WHEN publish_state='idle' AND scheduled_at IS NULL AND draft<>'' AND approved_version IS DISTINCT FROM version THEN 'drafts'
    WHEN publish_state='idle' AND draft='' AND scheduled_at IS NULL AND NOT auto_schedule_cancelled AND EXISTS(SELECT 1 FROM google_review_links l LEFT JOIN google_business_connections g ON g.owner=l.owner AND g.google_subject=l.google_subject WHERE l.business_id=r.business_id AND l.enabled AND l.ai_consent AND g.owner IS NOT NULL AND (old_reply_requested_at IS NOT NULL OR auto_attempt_at IS NOT NULL OR (l.auto_enabled AND ((data->>'starRating'='FOUR' AND l.auto_four) OR (data->>'starRating'='FIVE' AND l.auto_five)) AND nullif(data->>'createTime','')::timestamptz>coalesce(l.consent_at,now()-interval '1 day')))) THEN 'processing'
    ELSE 'unanswered' END AS review_status
  FROM google_live_reviews r JOIN google_review_links l ON l.business_id=r.business_id WHERE r.business_id=${businessId}
 ) classified WHERE (${filter}='all' OR (${filter}='tasks' AND review_status='drafts' AND current_task) OR review_status=${filter})
 ORDER BY data->>'updateTime' DESC NULLS LAST,id LIMIT 101 OFFSET ${offset}`;
 return {reviews:rows.slice(0,100),moreReviews:rows.length>100};
}

export async function bindGoogleLocation(owner:string,businessId:string,account:string,location:string,sql=liveDb(),makeClient=clientFor,customerEmail:string|null=null){
 if(customerEmail!==null){const customerOwner='customer:'+customerEmail.trim().toLowerCase();if(owner!==customerOwner&&owner!==`${customerOwner}:location:${businessId}`)throw new LiveReviewError('Connect your own Google account to choose a location.',403);}
 z.string().regex(/^accounts\/[A-Za-z0-9_-]+$/).parse(account);z.string().regex(/^locations\/[A-Za-z0-9_-]+$/).parse(location);
 const businesses=await sql`SELECT b.customer_id FROM businesses b JOIN customers c ON c.id=b.customer_id WHERE b.status IS DISTINCT FROM 'marketing_removed' AND b.id=${businessId} AND c.account_status='active' AND (${customerEmail===null} OR lower(c.email)=${customerEmail})`;
 const connections=await sql`SELECT google_subject FROM google_business_connections WHERE owner=${owner}`;
 if(!businesses[0] || !connections[0])throw new LiveReviewError('An active customer and connected Google account are required.');
 const client=await makeClient(owner);let token:string|undefined;let title='';let selectedAddress='';
 for(let page=0;page<100;page++){
  const result=await client.listLocations(account,token);const found=result.locations.find(l=>l.name===location);
  if(found){title=found.title || location;selectedAddress=[...(found.storefrontAddress?.addressLines||[]),found.storefrontAddress?.locality,found.storefrontAddress?.administrativeArea,found.storefrontAddress?.postalCode].filter(Boolean).join(', ');break;}token=result.nextPageToken;if(!token)break;
 }
 if(!title)throw new LiveReviewError('Choose a location returned by the connected Google account.');
 const parent=account+'/'+location;
 const preview=await client.listReviews(parent); // Read only the selected location before assignment.
 const rows=await sql`WITH linked AS (INSERT INTO google_review_links (business_id,customer_id,owner,google_subject,parent,title,ai_consent,auto_enabled,auto_four,auto_five,draft_low_stars,consent_at,review_total)
 VALUES (${businessId},${businesses[0].customer_id},${owner},${connections[0].google_subject},${parent},${title},false,false,false,false,false,NULL,${preview.totalReviewCount??null}) ON CONFLICT (business_id) DO UPDATE SET owner=EXCLUDED.owner,google_subject=EXCLUDED.google_subject,title=EXCLUDED.title,enabled=true,reconnected_to=NULL,last_error=NULL,sync_lock=NULL,sync_lock_until=NULL,maintenance_due_at=now(),settings_version=google_review_links.settings_version+1 WHERE google_review_links.customer_id=EXCLUDED.customer_id AND google_review_links.parent=EXCLUDED.parent RETURNING business_id), named AS (UPDATE businesses b SET business_name=${title},address=${selectedAddress} FROM linked l,customers c WHERE b.id=l.business_id AND b.customer_id=c.id AND c.marketing_onboarding_business_id=b.id AND c.marketing_onboarding_completed_at IS NULL RETURNING b.id) SELECT business_id FROM linked`;
 if(!rows.length)throw new LiveReviewError('This customer workspace or Google location is already assigned. Stop and remove its previous assignment first.');
 // Instant review alerts for this Google account (best effort; the routine check is the fallback).
 await registerAccountAlerts(client,account);
 return {linked:true};
}

export async function syncLiveReviews(actor:ReviewActor,businessId:string,sql=liveDb(),makeClient=clientFor,force=false){
 const link=await authorizedLink(actor,businessId,sql);if(!link.enabled)throw new LiveReviewError('Google review access is stopped.');
 // Completed runs have a server-enforced cooldown, including stale browser requests.
 if(!force&&!link.next_page&&link.synced_at&&Date.now()-new Date(link.synced_at).getTime()<15*60*1000)return {imported:0,more:false};
 const lock=randomUUID();
 const claims=await sql`UPDATE google_review_links SET sync_lock=${lock},sync_lock_until=now()+interval '3 minutes',checked_at=now()
 WHERE business_id=${businessId} AND enabled AND (sync_lock_until IS NULL OR sync_lock_until<now())
 AND (checked_at IS NULL OR checked_at<now()-interval '10 seconds')
 AND (${force} OR next_page IS NOT NULL OR synced_at IS NULL OR synced_at<now()-interval '15 minutes')
 AND customer_id=${link.customer_id} AND owner=${link.owner} AND parent=${link.parent} AND google_subject=${link.google_subject}
 RETURNING business_id,next_page,sync_run`;
 if(!claims.length)throw new LiveReviewError('A sync is running or was just requested. Please wait briefly.');
 try{
  // Read the cursor from the atomic claim, never the earlier authorization snapshot.
  const run=claims[0].sync_run || randomUUID();
  const client=await makeClient(String(link.owner));const page=await client.listReviews(String(link.parent),claims[0].next_page || undefined);
  for(const review of page.reviews){
   if(!/^[A-Za-z0-9_-]+$/.test(review.reviewId))throw new LiveReviewError('Google returned an invalid review identifier.');
   const name=link.parent+'/reviews/'+review.reviewId;
   if(review.name && review.name!==name)throw new LiveReviewError('Google returned a review from a different location.');
  }
  if(page.reviews.length)await sql`INSERT INTO google_live_reviews (business_id,resource,data,seen_run)
    SELECT ${businessId},${String(link.parent)+'/reviews/'}||(item->>'reviewId'),item,${run}::uuid
    FROM jsonb_array_elements(${JSON.stringify(page.reviews)}::jsonb) AS item
    WHERE EXISTS(SELECT 1 FROM google_review_links WHERE business_id=${businessId} AND enabled AND sync_lock=${lock})
    ON CONFLICT (resource) DO UPDATE SET data=EXCLUDED.data,fetched_at=now(),seen_run=EXCLUDED.seen_run,
    version=google_live_reviews.version+CASE WHEN google_live_reviews.data IS DISTINCT FROM EXCLUDED.data THEN 1 ELSE 0 END,
    -- The reviewer edited the text or stars of a review that has an unposted reply (and no reply on Google yet):
    -- an approved reply is finished and marked "Edited on Google" (never posted for the new text);
    -- an unposted autopilot 4-5 star draft is cleared so a fresh reply is written for the new text.
    google_edited_at=CASE WHEN (((google_live_reviews.data->>'comment') IS DISTINCT FROM (EXCLUDED.data->>'comment') OR (google_live_reviews.data->>'starRating') IS DISTINCT FROM (EXCLUDED.data->>'starRating')) AND coalesce(EXCLUDED.data->'reviewReply'->>'comment','')='' AND google_live_reviews.draft<>'') AND google_live_reviews.approved_version IS NOT NULL THEN now() ELSE google_live_reviews.google_edited_at END,
    auto_schedule_cancelled=CASE WHEN (((google_live_reviews.data->>'comment') IS DISTINCT FROM (EXCLUDED.data->>'comment') OR (google_live_reviews.data->>'starRating') IS DISTINCT FROM (EXCLUDED.data->>'starRating')) AND coalesce(EXCLUDED.data->'reviewReply'->>'comment','')='' AND google_live_reviews.draft<>'') AND google_live_reviews.approved_version IS NOT NULL THEN true ELSE google_live_reviews.auto_schedule_cancelled END,
    scheduled_at=CASE WHEN (((google_live_reviews.data->>'comment') IS DISTINCT FROM (EXCLUDED.data->>'comment') OR (google_live_reviews.data->>'starRating') IS DISTINCT FROM (EXCLUDED.data->>'starRating')) AND coalesce(EXCLUDED.data->'reviewReply'->>'comment','')='' AND google_live_reviews.draft<>'') THEN NULL ELSE google_live_reviews.scheduled_at END,
    draft=CASE WHEN (((google_live_reviews.data->>'comment') IS DISTINCT FROM (EXCLUDED.data->>'comment') OR (google_live_reviews.data->>'starRating') IS DISTINCT FROM (EXCLUDED.data->>'starRating')) AND coalesce(EXCLUDED.data->'reviewReply'->>'comment','')='' AND google_live_reviews.draft<>'' AND google_live_reviews.approved_version IS NULL AND google_live_reviews.draft_generated_at IS NOT NULL AND NOT google_live_reviews.auto_schedule_cancelled AND NOT google_live_reviews.suspected_spam AND (EXCLUDED.data->>'starRating') IN ('FOUR','FIVE')) THEN '' ELSE google_live_reviews.draft END,
    draft_generated_at=CASE WHEN (((google_live_reviews.data->>'comment') IS DISTINCT FROM (EXCLUDED.data->>'comment') OR (google_live_reviews.data->>'starRating') IS DISTINCT FROM (EXCLUDED.data->>'starRating')) AND coalesce(EXCLUDED.data->'reviewReply'->>'comment','')='' AND google_live_reviews.draft<>'' AND google_live_reviews.approved_version IS NULL AND google_live_reviews.draft_generated_at IS NOT NULL AND NOT google_live_reviews.auto_schedule_cancelled AND NOT google_live_reviews.suspected_spam AND (EXCLUDED.data->>'starRating') IN ('FOUR','FIVE')) THEN NULL ELSE google_live_reviews.draft_generated_at END,
    auto_attempt_at=CASE WHEN (((google_live_reviews.data->>'comment') IS DISTINCT FROM (EXCLUDED.data->>'comment') OR (google_live_reviews.data->>'starRating') IS DISTINCT FROM (EXCLUDED.data->>'starRating')) AND coalesce(EXCLUDED.data->'reviewReply'->>'comment','')='' AND google_live_reviews.draft<>'' AND google_live_reviews.approved_version IS NULL AND google_live_reviews.draft_generated_at IS NOT NULL AND NOT google_live_reviews.auto_schedule_cancelled AND NOT google_live_reviews.suspected_spam AND (EXCLUDED.data->>'starRating') IN ('FOUR','FIVE')) THEN NULL ELSE google_live_reviews.auto_attempt_at END
    WHERE google_live_reviews.business_id=EXCLUDED.business_id AND google_live_reviews.publish_state NOT IN ('publishing','uncertain')`;
  await sql`UPDATE google_review_links SET review_total=${page.totalReviewCount??null},next_page=${page.nextPageToken || null},sync_run=${page.nextPageToken?run:null},synced_at=now(),last_error=NULL,
   initial_import_completed_at=CASE WHEN ${!page.nextPageToken} THEN coalesce(initial_import_completed_at,now()) ELSE initial_import_completed_at END,
   maintenance_due_at=now()+CASE WHEN ${Boolean(page.nextPageToken)} THEN interval '1 minute' ELSE ${reviewPollMinutes()}*interval '1 minute' END
   WHERE business_id=${businessId} AND sync_lock=${lock}`;
  return {imported:page.reviews.length,more:Boolean(page.nextPageToken)};
 }catch(error){await sql`UPDATE google_review_links SET last_error=${reviewSyncErrorMessage(error)} WHERE business_id=${businessId} AND sync_lock=${lock}`;throw error;}
 finally{await sql`UPDATE google_review_links SET sync_lock=NULL,sync_lock_until=NULL WHERE business_id=${businessId} AND sync_lock=${lock}`;}
}

/** Queue every unanswered, undrafted older review of a location for an AI reply (4–5★) or owner draft (1–3★). */
export async function queueOlderReviews(businessId:string,ratings:{four:boolean;five:boolean;lowStars:boolean},sql=liveDb()){
 const rows=await sql`UPDATE google_live_reviews SET old_reply_requested_at=now()
  WHERE business_id=${businessId} AND NOT suspected_spam AND draft='' AND draft_generated_at IS NULL AND publish_state='idle' AND approved_version IS NULL
   AND old_reply_requested_at IS NULL AND NOT auto_schedule_cancelled AND coalesce(data->'reviewReply'->>'comment','')=''
   AND ((data->>'starRating'='FIVE' AND ${ratings.five}) OR (data->>'starRating'='FOUR' AND ${ratings.four}) OR (data->>'starRating' IN ('ONE','TWO','THREE') AND ${ratings.lowStars}))
  RETURNING id`;
 return rows.length;
}

export const liveSettingsSchema=z.object({businessId:z.string().uuid(),aiConsent:z.boolean(),autoEnabled:z.boolean(),four:z.boolean(),five:z.boolean(),style:z.enum(['friendly','professional','personal','short']),version:z.number().int().positive(),confirmAutomaticPosting:z.boolean(),lowStars:z.boolean().optional(),delayMinutes:z.union([z.literal(5),z.literal(20),z.literal(60),z.literal(120),z.literal(360),z.literal(1440)]).optional()}).strict();

export async function saveLiveSettings(actor:ReviewActor,input:z.infer<typeof liveSettingsSchema>,sql=liveDb()){
 const v=liveSettingsSchema.parse(input);const settingsLink=await authorizedLink(actor,v.businessId,sql);
 if(v.autoEnabled&&settingsLink.reviews_draft_only)throw new LiveReviewError('This package includes imports and drafts only. Autopilot is disabled.',403);
 if(v.autoEnabled && (!livePublishingEnabled() || !v.aiConsent || !v.confirmAutomaticPosting || (!v.four&&!v.five)))throw new LiveReviewError('Live publishing must be activated, AI allowed, and automatic posting expressly confirmed for selected ratings.');
 const rows=await sql`UPDATE google_review_links SET draft_low_stars=${v.lowStars??settingsLink.draft_low_stars??false},ai_consent=${v.aiConsent},auto_enabled=${v.autoEnabled},auto_four=${v.four},auto_five=${v.five},auto_style=${v.style},reply_delay_minutes=${v.delayMinutes??settingsLink.reply_delay_minutes??5},
 consent_at=CASE WHEN ${v.autoEnabled} THEN CASE WHEN auto_enabled AND auto_four=${v.four} AND auto_five=${v.five} THEN consent_at ELSE now() END ELSE NULL END,settings_version=settings_version+1
 WHERE business_id=${v.businessId} AND customer_id=${settingsLink.customer_id} AND parent=${settingsLink.parent} AND google_subject=${settingsLink.google_subject} AND enabled AND settings_version=${v.version} RETURNING settings_version`;
 if(!rows.length)throw new LiveReviewError('Settings changed. Reload and try again.');
 await sql`UPDATE google_live_reviews r SET scheduled_at=NULL,old_reply_requested_at=NULL FROM google_review_links l WHERE r.business_id=l.business_id AND l.business_id=${v.businessId} AND (NOT l.auto_enabled OR NOT l.ai_consent OR (r.scheduled_at IS NOT NULL AND r.schedule_consent_at IS DISTINCT FROM l.consent_at) OR (r.data->>'starRating'='FOUR' AND NOT l.auto_four) OR (r.data->>'starRating'='FIVE' AND NOT l.auto_five))`;
 // Turning automatic replies on answers the location's whole history too (worker drafts them newest first):
 // 4–5★ in the selected ratings get replies, 1–3★ get drafts for the owner when that option is on. Only on the off→on switch.
 const lowStars=v.lowStars??settingsLink.draft_low_stars??false;
 if(v.aiConsent&&v.autoEnabled&&!(settingsLink.ai_consent&&settingsLink.auto_enabled))await queueOlderReviews(v.businessId,{four:v.four,five:v.five,lowStars},sql);
 return rows[0];
}

const replyDelaySchema=z.union([z.literal(5),z.literal(20),z.literal(60),z.literal(120),z.literal(360),z.literal(1440)]);
export async function updateReviewReplyDelay(actor:ReviewActor,businessId:string,delayMinutes:number,sql=liveDb()){
 const delay=replyDelaySchema.parse(delayMinutes);
 await authorizedLink(actor,businessId,sql);
 const updated=await sql`UPDATE google_review_links SET reply_delay_minutes=${delay},settings_version=settings_version+1,draft_due_at=LEAST(draft_due_at,now())
  WHERE business_id=${businessId} AND enabled AND ai_consent RETURNING business_id,reply_delay_minutes`;
 if(!updated.length)throw new LiveReviewError('Reply timing can only be changed for an active Google Reviews location with AI replies enabled.');
 const rescheduled=await sql`UPDATE google_live_reviews r SET scheduled_at=greatest(now(),coalesce(r.draft_generated_at,r.created_at,now())+${delay}*interval '1 minute')
  FROM google_review_links l WHERE r.business_id=${businessId} AND l.business_id=r.business_id AND r.scheduled_at IS NOT NULL
  AND r.publish_state='idle' AND NOT r.auto_schedule_cancelled AND NOT r.suspected_spam AND r.approved_version IS NULL
  AND r.scheduled_version=r.version AND r.schedule_consent_at=l.consent_at AND coalesce(r.data->'reviewReply'->>'comment','')=''
  RETURNING r.id`;
 return {businessId,replyDelayMinutes:delay,rescheduled:rescheduled.length};
}

export async function stopLiveReviews(actor:ReviewActor,businessId:string,sql=liveDb()){
 // Stopping must remain possible after Google revokes the connection.
 const rows=await sql`UPDATE google_review_links l SET enabled=false,auto_enabled=false,ai_consent=false,profile_ai_enabled=false,settings_version=settings_version+1
 FROM businesses b JOIN customers c ON c.id=b.customer_id WHERE l.business_id=${businessId} AND b.id=l.business_id AND b.customer_id=l.customer_id
 AND (${actor.kind==='admin'} OR (lower(c.email)=${actorEmail(actor)} AND c.account_status='active')) RETURNING l.business_id`;
 if(!rows.length)throw new LiveReviewError('Workspace unavailable.',404);return {stopped:true};
}

export async function olderReviews(actor:ReviewActor,businessId:string,confirm=false,sql=liveDb()){
 const link=await authorizedLink(actor,businessId,sql);
 if(!link.enabled||!link.ai_consent)throw new LiveReviewError('Enable AI replies for this location first.');
 const rows=await sql`SELECT id,data,draft,draft_generated_at FROM google_live_reviews WHERE business_id=${businessId} AND (${Boolean(link.draft_low_stars)} OR data->>'starRating' NOT IN ('ONE','TWO','THREE')) AND NOT suspected_spam AND publish_state='idle' AND coalesce(data->'reviewReply'->>'comment','')='' AND fetched_at>now()-interval '30 days' AND scheduled_at IS NULL AND old_reply_requested_at IS NULL AND draft='' AND NULLIF(data->>'createTime','')::timestamptz<=coalesce(${link.consent_at||null}::timestamptz,now()) ORDER BY created_at LIMIT 5000`;
 const automatic=rows.filter(r=>link.auto_enabled&&((reviewStars(r.data)===4&&link.auto_four)||(reviewStars(r.data)===5&&link.auto_five))).length;
 if(confirm){
 await sql`UPDATE google_live_reviews SET old_reply_requested_at=now() WHERE business_id=${businessId} AND id=ANY(${rows.map(r=>String(r.id))}::uuid[]) AND draft='' AND publish_state='idle' AND NOT suspected_spam AND coalesce(data->'reviewReply'->>'comment','')=''`;
 await sql`UPDATE google_review_links SET maintenance_due_at=now() WHERE business_id=${businessId}`;
 }
 return {total:rows.length,scheduled:automatic,drafts:rows.length-automatic,queued:confirm,delayMinutes:link.reply_delay_minutes??5};
}
