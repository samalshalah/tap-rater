import { randomUUID } from "node:crypto";
import { generateReviewSuggestions, reviewerFirstName } from "../review-ai-provider";
import { resolveReviewWorkerAlert } from "../review-worker-alerts";
import { replyStyles } from "../review-ai-options";
import type { ReviewActor } from "../review-workspaces";
import { livePublishingEnabled, liveDb, LiveReviewError, actorEmail, reviewStars, clientFor, loadLiveReview, reserveAi, assertReviewNotSpam, scheduledReplyEligible, assertReviewServiceStillRunning, type LiveClient } from "./live-review-core";
import { GoogleBusinessError, type GoogleReview } from "./client";
import { REMOVED_ON_GOOGLE, REPLY_REFUSED_BY_GOOGLE, GOOGLE_STILL_CHECKING, MANUAL_REPLY_NOT_TAKEN, NOT_FOUND_RETRY_HOURS, replyReadyAt } from "./review-publish-issues";
export { REMOVED_ON_GOOGLE, REPLY_REFUSED_BY_GOOGLE, GOOGLE_STILL_CHECKING };

/** Hours Google's list may leave out a review, while still listing the rest of its location, before it counts as removed. */
const REMOVED_AFTER_HOURS = 24;
type GoogleReviewRead = { review: GoogleReview; fromGoogle: boolean } | { removed: true };

/**
 * Reads a review from Google before a write. Google's single-review read sometimes answers "not found" for a review
 * its list still returns (Dec 2026: NOVA Implant, Bingo Tires). Then the copy from the latest list sync is used, but
 * only while that sync is recent. A review the list has left out for a day while the rest of the location is still
 * listed was removed on Google. In any other case the original "not found" error stands.
 */
export async function readGoogleReview(client: LiveClient, review: Record<string, unknown>, sql = liveDb()): Promise<GoogleReviewRead> {
 try { return { review: await client.getReview(String(review.resource)), fromGoogle: true }; }
 catch (error) {
  if (!(error instanceof GoogleBusinessError) || error.code !== 'not_found') throw error;
  // synced_at moves with every page of the location's list sync, which walks every page about hourly and refreshes
  // fetched_at on each review it returns. (It skips reviews mid-publish, so only idle ones can count as removed.)
  const [state] = await sql`SELECT r.data,
   (l.synced_at>now()-interval '6 hours' AND l.last_error IS NULL AND r.fetched_at>=l.synced_at-interval '3 hours') AS listed,
   (l.synced_at>now()-interval '6 hours' AND l.last_error IS NULL AND r.publish_state='idle' AND r.fetched_at<l.synced_at-${REMOVED_AFTER_HOURS}*interval '1 hour') AS removed
   FROM google_live_reviews r JOIN google_review_links l ON l.business_id=r.business_id
   WHERE r.id=${String(review.id)}`;
  if (state?.listed) return { review: state.data as GoogleReview, fromGoogle: false };
  if (state?.removed) return { removed: true };
  throw error;
 }
}

/**
 * Deletes a review that was removed on Google, and closes the location's publish alert if nothing else is waiting.
 * If Google lists the review again later, the next sync imports it as a new review.
 */
export async function deleteRemovedReview(sql: ReturnType<typeof liveDb>, id: string, businessId: string, attemptId?: unknown) {
 await sql`DELETE FROM google_live_reviews WHERE id=${id} AND (publish_state='idle' OR attempt_id IS NOT DISTINCT FROM ${attemptId ?? null})`;
 await resolvePublishAlertIfClear(sql, businessId);
}

/**
 * Deletes reviews Google stopped listing: left out of a location's list for a day while the rest of that location is
 * still listed, and confirmed by Google's single-review read. A location where many reviews look removed at once is
 * skipped, because that points to a sync problem rather than removed reviews. A review Google still returns is kept.
 */
export async function deleteRemovedReviews(sql=liveDb(),makeClient=clientFor,limit=20){
 const candidates=await sql`SELECT id,business_id,owner,resource FROM (
  SELECT r.id,r.business_id,l.owner,r.resource,count(*) OVER(PARTITION BY r.business_id) AS missing,
   (SELECT count(*) FROM google_live_reviews t WHERE t.business_id=r.business_id) AS total
  FROM google_live_reviews r JOIN google_review_links l ON l.business_id=r.business_id
  WHERE l.enabled AND l.next_page IS NULL AND l.synced_at>now()-interval '6 hours' AND l.last_error IS NULL
   AND r.publish_state='idle' AND r.fetched_at<l.synced_at-${REMOVED_AFTER_HOURS}*interval '1 hour') c
  WHERE missing<=greatest(3,total/20) ORDER BY business_id,id LIMIT ${limit}`;
 let deleted=0;
 for(const row of candidates){try{
  const read=await readGoogleReview(await makeClient(String(row.owner)),row,sql);
  if('removed' in read){await deleteRemovedReview(sql,String(row.id),String(row.business_id));deleted++;}
  // Google still returns it, so it was not removed: mark it seen so it is not checked again every run.
  else if(read.fromGoogle)await sql`UPDATE google_live_reviews SET fetched_at=now() WHERE id=${row.id} AND publish_state='idle'`;
 }catch{/* A failed check leaves the review in place. */}}
 return deleted;
}

/** Google answered the reply write with a 4xx, so nothing was written and a later check cannot change the outcome. */
const definitiveRefusal = (error: unknown) => error instanceof GoogleBusinessError && [400, 401, 403, 404].includes(error.status);

export async function saveLiveDraft(actor:ReviewActor,id:string,draft:string,version:number,sql=liveDb()){
 const {review}=await loadLiveReview(actor,id,sql);assertReviewNotSpam(review);
 const rows=await sql`UPDATE google_live_reviews SET draft=${draft},version=version+1,publish_state='idle',auto_schedule_cancelled=true,scheduled_at=NULL,old_reply_requested_at=NULL WHERE id=${id} AND version=${version}
 AND NOT suspected_spam AND publish_state NOT IN ('publishing','uncertain') RETURNING version`;
 if(!rows.length)throw new LiveReviewError('This review changed or a publish is unresolved. Reload or check the publish result.');return rows[0];
}

export async function suggestLiveReply(actor:ReviewActor,id:string,sql=liveDb(),generate=generateReviewSuggestions){
 const {review,link}=await loadLiveReview(actor,id,sql);assertReviewNotSpam(review);
 if(!link.ai_consent)throw new LiveReviewError('Turn on AI replies for this location before generating a reply.');
 if(review.data.comment?.trim())await reserveAi(String(link.business_id),sql);
 const suggestions=await generate(String(link.business_name),reviewStars(review.data),review.data.comment || '',undefined,{businessId:String(link.business_id),customerId:String(link.customer_id),service:'review_manual'},reviewerFirstName(review.data.reviewer));
 await assertReviewServiceStillRunning(link,sql);
 return suggestions;
}

export async function generateLiveReply(actor:ReviewActor,id:string,version:number,sql=liveDb()){
 const {review,link}=await loadLiveReview(actor,id,sql);assertReviewNotSpam(review);
 if(!link.ai_consent)throw new LiveReviewError('Turn on AI replies for this location before generating a reply.');
 if(Number(review.version)!==version)throw new LiveReviewError('This review changed. Reload it before generating a reply.');
 if(review.data.reviewReply?.comment||review.publish_state==='published')throw new LiveReviewError('This review already has a reply on Google.');
 if(['publishing','uncertain'].includes(review.publish_state))throw new LiveReviewError('Check the current Google publish result before generating another reply.');
 await reserveAi(String(link.business_id),sql);
 const suggestions=await generateReviewSuggestions(String(link.business_name),reviewStars(review.data),review.data.comment||'',undefined,{businessId:String(link.business_id),customerId:String(link.customer_id),service:'review_manual'},reviewerFirstName(review.data.reviewer));
 await assertReviewServiceStillRunning(link,sql);
 const style=Object.hasOwn(replyStyles,String(link.auto_style))?String(link.auto_style):'friendly';
 const draft=suggestions[style as keyof typeof replyStyles];
 const rows=await sql`UPDATE google_live_reviews SET draft=${draft},version=version+1,publish_state='idle',approved_version=NULL,auto_schedule_cancelled=true,scheduled_at=NULL,old_reply_requested_at=NULL
  WHERE id=${id} AND version=${version} AND NOT suspected_spam AND publish_state NOT IN ('publishing','uncertain')
  AND coalesce(data->'reviewReply'->>'comment','')='' RETURNING version`;
 if(!rows.length)throw new LiveReviewError('This review changed while the reply was being prepared. Reload it and try again.');
 return {generated:true,draft,version:Number(rows[0].version),published:false};
}

export async function publishLiveReply(actor:ReviewActor,id:string,version:number,automatic=false,sql=liveDb(),makeClient=clientFor,rebaseAttempted=false){
 if(!livePublishingEnabled())throw new LiveReviewError('Live Google publishing is locked until API approval and the activation check are complete.');
 const {review,link}=await loadLiveReview(actor,id,sql);assertReviewNotSpam(review);
 if(link.reviews_draft_only)throw new LiveReviewError('This package includes imports and drafts only. Posting to Google and autopilot are disabled.',403);
 if(Number(review.version)!==version || !String(review.draft).trim())throw new LiveReviewError('Save and review the latest draft before publishing.');
 if(automatic && (!link.auto_enabled || !link.ai_consent || !scheduledReplyEligible(review,link)))throw new LiveReviewError('Automatic posting is no longer eligible.');
 if(automatic&&!review.old_reply_requested_at){
  // Google refuses replies to reviews it is still checking, so autopilot waits until a new review is old enough.
  const readyAt=replyReadyAt(review.data.createTime,review.created_at);
  if(readyAt>Date.now()){
   await sql`UPDATE google_live_reviews SET scheduled_at=${new Date(readyAt).toISOString()}::timestamptz WHERE id=${id} AND version=${version} AND publish_state='idle' AND scheduled_at IS NOT NULL`;
   return {published:false,waiting:true};
  }
 }
 if(automatic&&review.old_reply_requested_at){
  const [budget]=await sql`SELECT count(*)::int AS used,min(attempted_at)+interval '1 hour' AS next_at FROM google_live_reviews WHERE business_id=${link.business_id} AND old_reply_requested_at IS NOT NULL AND attempted_at>now()-interval '1 hour' AND publish_state IN ('published','publishing','uncertain')`;
  if(Number(budget?.used)>=60){await sql`UPDATE google_live_reviews SET scheduled_at=${budget.next_at}::timestamptz+interval '1 second' WHERE id=${id} AND version=${version} AND publish_state='idle'`;return {published:false};}
 }
 const client=await makeClient(String(link.owner));
 // Refresh immediately before a write so we do not blindly overwrite changes made on Google.
 const read=await readGoogleReview(client,review,sql);
 if('removed' in read){await deleteRemovedReview(sql,id,String(link.business_id));return {published:false,removed:true};}
 const current=read.review;
 if((current.reviewReply?.comment || '')!==(review.data.reviewReply?.comment || '')
  || current.comment!==review.data.comment || current.starRating!==review.data.starRating)
  throw new LiveReviewError('The review text, rating, or reply changed on Google. Refresh it before publishing.');
 if(automatic && !scheduledReplyEligible({...review,data:current},link))throw new LiveReviewError('This review now needs manual attention.');
 const attempt=randomUUID();
 const claimed=await sql`UPDATE google_live_reviews r SET publish_state='publishing',attempt_id=${attempt},attempted_reply=draft,attempted_at=now()
 FROM google_review_links l,businesses b,customers c,google_business_connections g
 WHERE r.id=${id} AND NOT r.suspected_spam AND r.version=${version} AND r.publish_state NOT IN ('publishing','uncertain') AND r.business_id=l.business_id AND l.enabled
 AND b.id=l.business_id AND b.customer_id=l.customer_id AND c.id=b.customer_id AND c.account_status='active' AND marketing_location_allowed(b.id)
 AND g.owner=l.owner AND g.google_subject=l.google_subject AND (${actor.kind==='admin'} OR lower(c.email)=${actorEmail(actor)})
 AND (${!automatic} OR (l.auto_enabled AND l.ai_consent AND l.settings_version=${link.settings_version} AND r.scheduled_at<=now() AND NOT r.auto_schedule_cancelled AND (r.old_reply_requested_at IS NULL OR (SELECT count(*) FROM google_live_reviews prior WHERE prior.business_id=r.business_id AND prior.old_reply_requested_at IS NOT NULL AND prior.attempted_at>now()-interval '1 hour' AND prior.publish_state IN ('published','publishing','uncertain'))<60) AND r.scheduled_version=r.version AND r.schedule_consent_at=l.consent_at)) RETURNING r.id`;
 if(!claimed.length){
  // Google sync can refresh metadata between the live read and the atomic claim.
  // If only the database version moved, and the saved reply and substantive Google
  // fields are still identical, safely rebase the queued version and repeat once.
  if(automatic&&!rebaseAttempted){
   const [latest]=await sql`SELECT r.version,r.draft,r.data,r.publish_state,r.scheduled_at,r.auto_schedule_cancelled,r.suspected_spam,
    l.settings_version,l.consent_at FROM google_live_reviews r JOIN google_review_links l ON l.business_id=r.business_id WHERE r.id=${id}`;
   const sameReview=latest&&String(latest.draft)===String(review.draft)
    &&String(latest.data?.comment||'')===String(current.comment||'')
    &&String(latest.data?.starRating||'')===String(current.starRating||'')
    &&String(latest.data?.reviewReply?.comment||'')===String(current.reviewReply?.comment||'');
   if(sameReview&&latest.publish_state==='idle'&&Number(latest.version)!==version&&latest.scheduled_at&&new Date(latest.scheduled_at).getTime()<=Date.now()
    &&!latest.auto_schedule_cancelled&&!latest.suspected_spam&&Number(latest.settings_version)===Number(link.settings_version)
    &&new Date(latest.consent_at).getTime()===new Date(link.consent_at).getTime()){
    const rebased=await sql`UPDATE google_live_reviews r SET scheduled_version=r.version FROM google_review_links l
     WHERE r.id=${id} AND r.version=${latest.version} AND r.draft=${review.draft} AND r.publish_state='idle' AND r.scheduled_at<=now()
      AND NOT r.auto_schedule_cancelled AND NOT r.suspected_spam AND r.data->>'comment' IS NOT DISTINCT FROM ${current.comment||null}
      AND r.data->>'starRating'=${current.starRating} AND coalesce(r.data->'reviewReply'->>'comment','')=${current.reviewReply?.comment||''}
      AND r.business_id=l.business_id AND l.enabled AND l.ai_consent AND l.auto_enabled AND l.settings_version=${link.settings_version}
      AND r.schedule_consent_at=l.consent_at RETURNING r.version`;
    if(rebased.length)return publishLiveReply(actor,id,Number(rebased[0].version),automatic,sql,makeClient,true);
   }
  }
  const [state]=await sql`SELECT r.version,r.publish_state,r.scheduled_at,r.scheduled_version,r.schedule_consent_at,r.auto_schedule_cancelled,r.suspected_spam,
   l.enabled,l.ai_consent,l.auto_enabled,l.settings_version,l.consent_at,c.account_status,marketing_location_allowed(b.id) AS licensed,
   EXISTS(SELECT 1 FROM google_business_connections gc WHERE gc.owner=l.owner AND gc.google_subject=l.google_subject) AS connected,
   (SELECT count(*)::int FROM google_live_reviews p WHERE p.business_id=r.business_id AND p.old_reply_requested_at IS NOT NULL AND p.attempted_at>now()-interval '1 hour' AND p.publish_state IN ('published','publishing','uncertain')) AS recent_old_reply_attempts
   FROM google_live_reviews r JOIN google_review_links l ON l.business_id=r.business_id JOIN businesses b ON b.id=l.business_id AND b.customer_id=l.customer_id
   JOIN customers c ON c.id=b.customer_id WHERE r.id=${id}`;
  if(state&&automatic&&Number(state.recent_old_reply_attempts)>=60){
   const [budget]=await sql`SELECT min(attempted_at)+interval '1 hour' AS next_at FROM google_live_reviews WHERE business_id=${link.business_id} AND old_reply_requested_at IS NOT NULL AND attempted_at>now()-interval '1 hour' AND publish_state IN ('published','publishing','uncertain')`;
   await sql`UPDATE google_live_reviews SET scheduled_at=greatest(now(),${budget?.next_at||null}::timestamptz)+interval '1 second' WHERE id=${id} AND version=${version} AND publish_state='idle'`;
   return {published:false};
  }
  const reason=!state?'Review was removed or is no longer available.'
   :state.publish_state!=='idle'?'Another publish check has already claimed this review.'
   :Number(state.version)!==version?'The saved reply changed while it was being checked.'
   :Number(state.scheduled_version)!==Number(state.version)?'The automatic queue version no longer matches the saved reply.'
   :!state.scheduled_at||new Date(state.scheduled_at).getTime()>Date.now()?'This reply is no longer due for posting.'
   :!state.enabled||!state.ai_consent||!state.auto_enabled?'Automatic replies were turned off for this location.'
   :!state.connected?'The Google connection is no longer available.'
   :state.account_status!=='active'||!state.licensed?'The client account or location access is inactive.'
   :Number(state.settings_version)!==Number(link.settings_version)||new Date(state.consent_at).getTime()!==new Date(link.consent_at).getTime()||new Date(state.schedule_consent_at).getTime()!==new Date(state.consent_at).getTime()?'The location reply settings changed while this reply was queued.'
   :state.auto_schedule_cancelled?'This automatic reply was cancelled.'
   :state.suspected_spam?'This review is flagged for spam review.'
   :'A concurrent queue update prevented this reply from being claimed. No Google reply was sent.';
  throw new LiveReviewError(`Automatic publishing stopped: ${reason}`);
 }
 try{
  const reply=await client.publishReply(String(review.resource),String(review.draft));
  if(reply.comment!==review.draft)throw new LiveReviewError('Google did not confirm the exact reply. Check the publishing result.');
  await sql`UPDATE google_live_reviews SET data=jsonb_set(data,'{reviewReply}',${JSON.stringify(reply)}::jsonb),publish_state='published',version=version+1,fetched_at=now(),scheduled_at=NULL,last_publish_error=NULL WHERE id=${id} AND attempt_id=${attempt}`;
  return {published:true};
 }catch(error){
  const notFound=error instanceof GoogleBusinessError&&error.status===404;
  if(notFound){
   // Google answers "not found" for a new review it is still checking, and for a review that was removed.
   // Nothing was written. A removed review is deleted; one Google still lists is tried again later.
   let read:GoogleReviewRead|null=null;
   try{read=await readGoogleReview(client,review,sql);}catch{read=null;}
   if(read&&'removed' in read){await deleteRemovedReview(sql,id,String(link.business_id),attempt);return {published:false,removed:true};}
   if(!automatic){
    await sql`UPDATE google_live_reviews SET publish_state='idle',last_publish_error=NULL WHERE id=${id} AND attempt_id=${attempt}`;
    throw new LiveReviewError(MANUAL_REPLY_NOT_TAKEN);
   }
   const retries=NOT_FOUND_RETRY_HOURS.length;
   const [retry]=await sql`UPDATE google_live_reviews SET publish_state='idle',
    scheduled_at=CASE WHEN schedule_failures<${retries} THEN now()+(${[...NOT_FOUND_RETRY_HOURS]}::int[])[schedule_failures+1]*interval '1 hour' ELSE NULL END,
    last_publish_error=CASE WHEN schedule_failures<${retries} THEN ${GOOGLE_STILL_CHECKING} ELSE ${REPLY_REFUSED_BY_GOOGLE} END,
    schedule_failures=CASE WHEN schedule_failures<${retries} THEN schedule_failures+1 ELSE greatest(schedule_failures,5) END
    WHERE id=${id} AND attempt_id=${attempt} RETURNING scheduled_at`;
   if(retry?.scheduled_at)return {published:false,waiting:true};
   // Still refused after every retry: final, and the location's publish alert stays open for a person.
   throw new LiveReviewError(REPLY_REFUSED_BY_GOOGLE);
  }
  if(definitiveRefusal(error)){
   // Nothing was written, so a "Check publish result" read is not needed (and fails the same way for these reviews).
   // A refused reply is final: it is not retried, and the location's publish alert stays open for a person.
   const message=(error as Error).message;
   await sql`UPDATE google_live_reviews SET publish_state='idle',scheduled_at=NULL,last_publish_error=${message.slice(0,1000)} WHERE id=${id} AND attempt_id=${attempt}`;
   throw new LiveReviewError(message);
  }
  const message=error instanceof Error?error.message:'Google did not confirm the reply.';
  await sql`UPDATE google_live_reviews SET publish_state='uncertain',last_publish_error=${message.slice(0,1000)} WHERE id=${id} AND attempt_id=${attempt}`;
  throw new LiveReviewError('Publishing was not confirmed. Use Check publish result before taking another action. No automatic retry will be sent.');
 }
}

export async function reconcileLiveReply(actor:ReviewActor,id:string,sql=liveDb(),makeClient=clientFor){
 const {review,link}=await loadLiveReview(actor,id,sql);
 if(!['publishing','uncertain'].includes(review.publish_state))return {resolved:true};
 if(Date.now()-new Date(review.attempted_at).getTime()<60_000)throw new LiveReviewError('Wait one minute for the outstanding Google request to finish.');
 const read=await readGoogleReview(await makeClient(String(link.owner)),review,sql);
 if('removed' in read){
  await deleteRemovedReview(sql,id,String(link.business_id),review.attempt_id);
  return {resolved:true,published:false,alreadyReplied:false,queued:false,needsAttention:false,removed:true};
 }
 const current=read.review;
 const actualReply=String(current.reviewReply?.comment||'').trim();
 const matched=Boolean(actualReply)&&actualReply===String(review.attempted_reply||'').trim();
 const stale=Date.now()-new Date(review.attempted_at).getTime()>300_000;
 const hasOtherReply=Boolean(actualReply)&&!matched;
 const rating=reviewStars(current);
 const starEnabled=(rating===4&&link.auto_four)||(rating===5&&link.auto_five);
 const withinConsent=Boolean(review.old_reply_requested_at||(
  current.createTime&&link.consent_at&&new Date(current.createTime).getTime()>new Date(link.consent_at).getTime()
 ));
 const retryable=stale&&!actualReply&&Boolean(link.enabled&&link.ai_consent&&link.auto_enabled&&link.consent_at&&starEnabled
  &&review.draft&&!review.suspected_spam&&!review.auto_schedule_cancelled&&withinConsent
  &&review.schedule_consent_at&&new Date(review.schedule_consent_at).getTime()===new Date(link.consent_at).getTime()
  &&Number(review.schedule_failures||0)<5);
 const nextState=matched?'published':hasOtherReply||stale?'idle':'uncertain';
 const updated=await sql`UPDATE google_live_reviews SET data=${JSON.stringify(current)}::jsonb,fetched_at=CASE WHEN ${read.fromGoogle} THEN now() ELSE fetched_at END,
  publish_state=${nextState},version=version+1,
  scheduled_at=CASE WHEN ${retryable} THEN now() ELSE NULL END,
  scheduled_version=CASE WHEN ${retryable} THEN version+1 ELSE NULL END,
  schedule_consent_at=CASE WHEN ${retryable} THEN schedule_consent_at ELSE NULL END,
  schedule_failures=CASE WHEN ${retryable} THEN schedule_failures+1 WHEN ${hasOtherReply} THEN 0 ELSE schedule_failures END,
  last_publish_error=CASE WHEN ${matched||hasOtherReply||retryable} THEN NULL ELSE last_publish_error END,
  auto_schedule_cancelled=CASE WHEN ${hasOtherReply} THEN true ELSE auto_schedule_cancelled END
 WHERE id=${id} AND attempt_id=${review.attempt_id} AND publish_state IN ('publishing','uncertain') RETURNING id`;
 if(!updated.length)throw new LiveReviewError('This review changed while Google was being checked. Refresh its status.');
 if(matched||hasOtherReply)await resolvePublishAlertIfClear(sql,String(link.business_id));
 return {resolved:matched||hasOtherReply||stale,published:matched,alreadyReplied:hasOtherReply,queued:retryable,needsAttention:stale&&!matched&&!hasOtherReply&&!retryable};
}

/** Verify the live Google record before recovering a failed 4–5-star automatic reply. */
export async function verifyAndRecoverLiveReply(actor:ReviewActor,id:string,businessId:string,sql=liveDb(),makeClient=clientFor,automatic=false){
 const {review,link}=await loadLiveReview(actor,id,sql);
 if(String(review.business_id)!==businessId)throw new LiveReviewError('This review does not belong to the selected location.',404);
 if(['publishing','uncertain'].includes(review.publish_state))return reconcileLiveReply(actor,id,sql,makeClient);
 const failed = Number(review.schedule_failures || 0) > 0 || (!automatic && Boolean(review.last_publish_error));
 if(review.publish_state!=='idle'||!String(review.draft || '').trim()||review.scheduled_at||!failed)throw new LiveReviewError('This review is no longer a failed automatic reply. Refresh the location status.');
 const read=await readGoogleReview(await makeClient(String(link.owner)),review,sql);
 if('removed' in read){
  await deleteRemovedReview(sql,id,String(link.business_id));
  return {resolved:true,published:false,alreadyReplied:false,queued:false,needsAttention:false,removed:true};
 }
 const current=read.review;
 // Keep the list sync's time when the copy came from it, so a review Google stops listing still ages out as removed.
 const fetchedAt=new Date(!read.fromGoogle&&review.fetched_at?review.fetched_at:Date.now()).toISOString();
 if(current.reviewId!==review.data.reviewId||(current.name&&current.name!==review.resource))throw new LiveReviewError('Google returned a different review. No reply was queued.');
 const actualReply=String(current.reviewReply?.comment||'').trim();
 if(actualReply){
  const updated=await sql`UPDATE google_live_reviews SET data=${JSON.stringify(current)}::jsonb,fetched_at=${fetchedAt}::timestamptz,version=version+1,scheduled_at=NULL,scheduled_version=NULL,schedule_consent_at=NULL,schedule_failures=0,last_publish_error=NULL,auto_schedule_cancelled=true
   WHERE id=${id} AND version=${review.version} AND publish_state='idle' RETURNING id`;
  if(!updated.length)throw new LiveReviewError('This review changed during the Google check. Refresh its status.');
  await resolvePublishAlertIfClear(sql,String(link.business_id));
  return {resolved:true,published:actualReply===String(review.attempted_reply||'').trim(),alreadyReplied:true,queued:false,needsAttention:false};
 }
 const rating=reviewStars(current),starEnabled=(rating===4&&link.auto_four)||(rating===5&&link.auto_five);
 const withinConsent=Boolean(review.old_reply_requested_at||(current.createTime&&link.consent_at&&new Date(current.createTime).getTime()>new Date(link.consent_at).getTime()));
 const contentChanged = current.starRating !== review.data.starRating
  || (current.comment || '').trim() !== (review.data.comment || '').trim()
  || review.last_publish_error === 'The review text, rating, or reply changed on Google. Refresh it before publishing.';
 const autopilotEligible = Boolean(link.enabled&&link.ai_consent&&link.auto_enabled&&link.consent_at&&starEnabled&&!review.suspected_spam&&!review.auto_schedule_cancelled&&review.approved_version==null&&withinConsent);
 if(contentChanged && autopilotEligible){
  // The customer edited a 4–5★ review: write a fresh draft for the new text instead of parking the old one.
  // It is scheduled again only after the new draft is saved, so this repeats only if the review changes again.
  await sql`UPDATE google_live_reviews SET data=${JSON.stringify(current)}::jsonb,fetched_at=${fetchedAt}::timestamptz,version=version+1,draft='',draft_generated_at=NULL,auto_attempt_at=NULL,
   scheduled_at=NULL,scheduled_version=NULL,schedule_consent_at=NULL,last_publish_error=NULL
   WHERE id=${id} AND version=${review.version} AND publish_state='idle'`;
  return {resolved:true,published:false,alreadyReplied:false,queued:false,needsAttention:false};
 }
 if(contentChanged || !autopilotEligible){
  // An edited review whose reply a person approved is finished: marked "Edited on Google", never posted for the new text.
  await sql`UPDATE google_live_reviews SET data=${JSON.stringify(current)}::jsonb,fetched_at=${fetchedAt}::timestamptz,version=version+1,scheduled_at=NULL,scheduled_version=NULL,schedule_consent_at=NULL,auto_schedule_cancelled=true,
   google_edited_at=CASE WHEN ${contentChanged} THEN now() ELSE google_edited_at END
   WHERE id=${id} AND version=${review.version} AND publish_state='idle'`;
  return {resolved:true,published:false,alreadyReplied:false,queued:false,needsAttention:!contentChanged,editedOnGoogle:contentChanged};
 }
 const updated=await sql`UPDATE google_live_reviews r SET data=${JSON.stringify(current)}::jsonb,fetched_at=${fetchedAt}::timestamptz,version=r.version+1,
  scheduled_at=now(),scheduled_version=r.version+1,schedule_consent_at=l.consent_at,
  schedule_failures=${automatic?Number(review.schedule_failures||0)+1:0},last_publish_error=NULL
  FROM google_review_links l,businesses b,customers c,google_business_connections g
  WHERE r.id=${id} AND r.version=${review.version} AND r.business_id=l.business_id AND r.publish_state='idle'
  AND r.scheduled_at IS NULL AND (r.schedule_failures>0 OR (${!automatic} AND nullif(r.last_publish_error,'') IS NOT NULL))
  AND NOT r.suspected_spam AND NOT r.auto_schedule_cancelled AND r.approved_version IS NULL AND r.draft=${review.draft}
  AND coalesce(r.data->'reviewReply'->>'comment','')=''
  AND b.id=l.business_id AND b.customer_id=l.customer_id AND c.id=b.customer_id AND c.account_status='active'
  AND marketing_location_allowed(b.id) AND g.owner=l.owner AND g.google_subject=l.google_subject
  AND l.owner=${link.owner} AND l.google_subject=${link.google_subject} AND l.parent=${link.parent}
  AND l.enabled AND l.ai_consent AND l.auto_enabled AND l.settings_version=${link.settings_version} AND l.consent_at IS NOT NULL
  AND ((${rating}::int=4 AND l.auto_four) OR (${rating}::int=5 AND l.auto_five))
  AND (r.old_reply_requested_at IS NOT NULL OR ${current.createTime||null}::timestamptz>l.consent_at)
  RETURNING r.id`;
 if(!updated.length)throw new LiveReviewError('This review changed during the Google check. Refresh its status.');
 return {resolved:true,published:false,alreadyReplied:false,queued:true,needsAttention:false};
}

export async function resolvePublishAlertIfClear(sql:ReturnType<typeof liveDb>,businessId:string){
 const [row]=await sql`SELECT EXISTS(SELECT 1 FROM google_live_reviews r WHERE r.business_id=${businessId}
  AND (r.publish_state IN ('publishing','uncertain') OR (r.publish_state='idle' AND r.schedule_failures>0 AND r.scheduled_at IS NULL AND r.draft<>'' AND coalesce(r.data->'reviewReply'->>'comment','')=''))) AS pending`;
 if(!row?.pending)await resolveReviewWorkerAlert(sql,businessId,'publish');
}

export async function approveLiveDraft(actor:ReviewActor,id:string,version:number,sql=liveDb()){
 const {review}=await loadLiveReview(actor,id,sql);assertReviewNotSpam(review);
 const rows=await sql`UPDATE google_live_reviews SET approved_version=version WHERE id=${id} AND version=${version} AND draft<>'' AND NOT suspected_spam AND publish_state='idle' RETURNING approved_version`;
 if(!rows.length)throw new LiveReviewError('Save and review the latest draft before approving.');
 return {approved:true};
}

export async function flagLiveReview(actor:ReviewActor,id:string,spam:boolean,version:number,sql=liveDb()){
 await loadLiveReview(actor,id,sql);
 const rows=await sql`UPDATE google_live_reviews SET suspected_spam=${spam},approved_version=NULL,version=version+1,scheduled_at=NULL,old_reply_requested_at=NULL
 WHERE id=${id} AND version=${version} AND publish_state NOT IN ('publishing','uncertain') RETURNING version`;
 if(!rows.length)throw new LiveReviewError('This review changed. Reload before changing its spam flag.',409);
 return {flagged:spam,published:false};
}

export async function cancelScheduledReply(actor:ReviewActor,id:string,sql=liveDb()){
 await loadLiveReview(actor,id,sql);
 const rows=await sql`UPDATE google_live_reviews SET auto_schedule_cancelled=true,scheduled_at=NULL,old_reply_requested_at=NULL WHERE id=${id} AND publish_state='idle' RETURNING id`;
 if(!rows.length)throw new LiveReviewError('Reply is already being submitted. Refresh its status.');
 return {cancelled:true};
}
