import {businessOptimizationEnabled} from './business-optimization-feature';
import { z } from 'zod';
import { liveDb, LiveReviewError } from './google-business/live-reviews';
import type { ReviewActor } from './review-workspaces';

const text = (max: number) => z.string().trim().max(max);
export const publicUrl = text(2048).refine(value => {
  if (!value) return true;
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password; } catch { return false; }
}, 'Use a public http or https URL.');
export const listingStatuses = ['not_checked','listed','needs_update','missing','unavailable'] as const;
export const localMutation = z.discriminatedUnion('action', [
  z.object({action:z.literal('scanListings'),businessId:z.string().uuid()}).strict(),
  z.object({action:z.literal('setServicePaused'),businessId:z.string().uuid(),paused:z.boolean(),version:z.number().int().positive()}).strict(),
  z.object({action:z.literal('deleteLocation'),businessId:z.string().uuid(),version:z.number().int().positive()}).strict(),
  z.object({ action:z.literal('createLocation'), customerId:z.string().uuid().optional(), name:text(200).min(1), address:text(1000), phone:text(80), website:publicUrl }).strict(),
  z.object({ action:z.literal('updateLocation'), businessId:z.string().uuid(), name:text(200).min(1), address:text(1000), phone:text(80), website:publicUrl, category:text(100), description:text(750), hours:text(1000), version:z.number().int().positive() }).strict(),
  z.object({ action:z.literal('advanceListing'), businessId:z.string().uuid(), directory:text(100).min(1), state:z.enum(['approved','submitted','resolved']), profileVersion:z.number().int().positive(), version:z.number().int().positive() }).strict(),
  z.object({ action:z.literal('saveListing'), businessId:z.string().uuid(), directory:text(100).min(1), status:z.enum(listingStatuses), listingUrl:publicUrl, listedName:text(200), listedAddress:text(1000), listedPhone:text(80), notes:text(4000), listedWebsite:publicUrl.default(''), checked:z.boolean().default(false), version:z.number().int().nonnegative() }).strict(),
]);
const email = (actor:ReviewActor) => actor.kind==='customer' ? actor.email.trim().toLowerCase() : '';

export async function localSnapshot(actor:ReviewActor, sql=liveDb(), preview=false) {
  const locationsQuery = sql`SELECT b.id,b.customer_id,b.business_name,b.address,b.phone,b.website_url,b.local_profile_version,b.local_category,b.local_description,b.local_hours,c.email,
   EXISTS(SELECT 1 FROM reviews_period_licences p WHERE p.customer_id=b.customer_id) AS plan_managed,marketing_location_allowed(b.id) AS plan_active,l.title AS google_title,l.enabled,l.service_paused,review_service_pause_allowed(b.customer_id) AS service_pause_available,l.synced_at,l.next_page,l.last_error,l.draft_error,l.draft_due_at,l.ai_consent,EXISTS(SELECT 1 FROM reviews_draft_only_customers policy WHERE policy.customer_id=b.customer_id) AS reviews_draft_only,l.auto_style,l.auto_enabled,l.auto_four,l.auto_five,l.draft_low_stars,l.reply_delay_minutes,l.settings_version,l.profile_ai_enabled,
   (SELECT jsonb_build_object('name',p.observed->>'name','category',p.observed->>'categories','description',p.observed->>'description','hours',p.observed->>'hours','phone',p.observed->>'phone','website',p.observed->>'website','address',p.observed->>'address') FROM google_profile_drafts p WHERE p.business_id=b.id AND p.parent=l.parent AND p.google_subject=l.google_subject) AS google_profile,
   (g.owner IS NOT NULL AND (l.enabled OR l.service_paused)) AS connected, (l.business_id IS NOT NULL) AS google_assignment_exists,coalesce(l.enabled,false) AS google_enabled,(g.owner IS NOT NULL) AS google_connection_available,
   (SELECT count(*)::int FROM google_live_reviews r WHERE r.business_id=l.business_id AND r.fetched_at>now()-interval '30 days') AS review_count,
   (SELECT count(*)::int FROM google_live_reviews r WHERE r.business_id=l.business_id AND r.fetched_at>now()-interval '30 days' AND NOT r.suspected_spam AND coalesce(r.data->'reviewReply'->>'comment','')='') AS unanswered_count,
   (SELECT count(*)::int FROM google_live_reviews r WHERE r.business_id=l.business_id AND r.fetched_at>now()-interval '30 days' AND NOT r.suspected_spam AND NOT r.auto_schedule_cancelled AND r.data->>'starRating' IN ('FOUR','FIVE') AND coalesce(r.data->'reviewReply'->>'comment','')='') AS positive_unanswered_count,
   (SELECT count(*)::int FROM google_live_reviews r WHERE r.business_id=l.business_id AND r.fetched_at>now()-interval '30 days' AND NOT r.suspected_spam AND r.draft<>'' AND r.publish_state<>'published' AND coalesce(r.data->'reviewReply'->>'comment','')='' AND r.google_edited_at IS NULL) AS draft_count,
   (SELECT count(*)::int FROM google_live_reviews r WHERE r.business_id=l.business_id AND r.fetched_at>now()-interval '30 days' AND NOT r.suspected_spam AND r.data->>'starRating' IN ('ONE','TWO','THREE') AND coalesce(r.data->'reviewReply'->>'comment','')='' AND r.draft<>'' AND r.publish_state<>'published' AND coalesce(r.data->'reviewReply'->>'comment','')='' AND r.google_edited_at IS NULL) AS manual_draft_count,
   (SELECT count(*)::int FROM google_live_reviews r WHERE r.business_id=l.business_id AND r.fetched_at>now()-interval '30 days' AND NOT r.suspected_spam AND r.draft<>'' AND r.publish_state<>'published' AND coalesce(r.data->'reviewReply'->>'comment','')='' AND r.google_edited_at IS NULL AND (r.old_reply_requested_at>timestamptz '2026-11-07T16:45:00.000Z' OR nullif(r.data->>'createTime','')::timestamptz>greatest(timestamptz '2026-11-07T16:45:00.000Z',coalesce(l.initial_import_completed_at,l.consent_at,timestamptz '2026-11-07T16:45:00.000Z')))) AS active_draft_count,
   (SELECT count(*)::int FROM google_live_reviews r WHERE r.business_id=l.business_id AND r.fetched_at>now()-interval '30 days' AND NOT r.suspected_spam AND r.draft<>'' AND r.publish_state<>'published' AND coalesce(r.data->'reviewReply'->>'comment','')='' AND r.google_edited_at IS NULL AND NOT coalesce(r.old_reply_requested_at>timestamptz '2026-11-07T16:45:00.000Z' OR nullif(r.data->>'createTime','')::timestamptz>greatest(timestamptz '2026-11-07T16:45:00.000Z',coalesce(l.initial_import_completed_at,l.consent_at,timestamptz '2026-11-07T16:45:00.000Z')),false)) AS historical_draft_count,
   (SELECT jsonb_build_object('sum',coalesce(sum(CASE r.data->>'starRating' WHEN 'ONE' THEN 1 WHEN 'TWO' THEN 2 WHEN 'THREE' THEN 3 WHEN 'FOUR' THEN 4 WHEN 'FIVE' THEN 5 END),0),'count',count(*) FILTER (WHERE r.data->>'starRating' IN ('ONE','TWO','THREE','FOUR','FIVE'))) FROM google_live_reviews r WHERE r.business_id=l.business_id AND r.fetched_at>now()-interval '30 days') AS rating_summary,
   (SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM (SELECT left(r.data->>'createTime',7) AS month,r.data->>'starRating' AS rating,count(*)::int AS count FROM google_live_reviews r WHERE r.business_id=l.business_id AND r.fetched_at>now()-interval '30 days' AND left(r.data->>'createTime',7)>=to_char(current_date-interval '11 months','YYYY-MM') GROUP BY 1,2 ORDER BY 1,2) x) AS review_growth
   FROM businesses b JOIN customers c ON c.id=b.customer_id
   LEFT JOIN google_review_links l ON l.business_id=b.id AND l.customer_id=b.customer_id
   LEFT JOIN google_business_connections g ON g.owner=l.owner AND g.google_subject=l.google_subject
   WHERE b.status IS DISTINCT FROM 'marketing_removed' AND c.account_status='active' AND (${actor.kind==='admin'} OR lower(c.email)=${email(actor)})
   ORDER BY c.email,b.business_name,b.address,b.id`;
  const listingsQuery = businessOptimizationEnabled||preview ? sql`SELECT d.* FROM local_directory_listings d JOIN businesses b ON b.id=d.business_id JOIN customers c ON c.id=b.customer_id
    WHERE b.status IS DISTINCT FROM 'marketing_removed' AND d.customer_id=b.customer_id AND c.account_status='active' AND (${actor.kind==='admin'} OR lower(c.email)=${email(actor)}) ORDER BY d.directory` : [];
  const scansQuery = businessOptimizationEnabled||preview ? sql`SELECT DISTINCT ON (s.business_id) s.business_id,s.created_at,s.found,s.needs_update,s.not_found FROM local_listing_scans s JOIN businesses b ON b.id=s.business_id JOIN customers c ON c.id=b.customer_id
    WHERE c.account_status='active' AND (${actor.kind==='admin'} OR lower(c.email)=${email(actor)}) ORDER BY s.business_id,s.created_at DESC` : [];
  const customersQuery = actor.kind==='admin' ? sql`SELECT id,email FROM customers WHERE account_status='active' ORDER BY email` : [];
  const licensesQuery=actor.kind==='customer'?sql`SELECT a.location_limit,a.unlimited_locations,CASE WHEN p.customer_id IS NOT NULL THEN (SELECT count(*)::int FROM reviews_period_assignments r WHERE r.customer_id=c.id AND r.subscription_id=p.subscription_id AND r.period_start=p.period_start) ELSE (SELECT count(*)::int FROM marketing_location_access m WHERE m.customer_id=c.id AND m.enabled) END AS used,p.period_end AS reserved_until,(p.customer_id IS NOT NULL) AS period_locked FROM customers c JOIN customer_marketing_access a ON a.customer_id=c.id LEFT JOIN reviews_period_licences p ON p.customer_id=c.id WHERE lower(c.email)=${email(actor)} AND a.status IN ('active','testing') AND (a.expires_at IS NULL OR a.expires_at>now())`:[];
  // Independent reads share one network wait; authorization remains in each query.
  const [locations,listings,customers,licenseRows,listingScans]=await Promise.all([locationsQuery,listingsQuery,customersQuery,licensesQuery,scansQuery]);
  const licenses=actor.kind==='customer'?licenseRows[0]:null;
  return {locations,listings,customers,licenses,listingScans};
}

export async function mutateLocal(actor:ReviewActor, input:unknown, sql=liveDb()) {
  const v=localMutation.parse(input);
  if(v.action==='scanListings')throw new LiveReviewError('Use the listing scan action.',400);
  if(v.action==='setServicePaused') {
    if(actor.kind!=='customer')throw new LiveReviewError('Service pause is managed by the customer.',403);
    const rows=await sql`SELECT * FROM set_review_service_paused(${email(actor)},${v.businessId}::uuid,${v.paused},${v.version})`;
    if(!rows.length)throw new LiveReviewError('This service changed or cannot be resumed. Refresh and check your connection and subscription.',409);
    return rows[0];
  }
  if(v.action==='createLocation') {
    if(actor.kind==='customer' && v.customerId) throw new LiveReviewError('Customer assignment is managed by Tap Rater.',403);
    if(actor.kind==='admin' && !v.customerId) throw new LiveReviewError('Choose a customer.',400);
    const rows=await sql`SELECT create_marketing_business(c.id,${v.name},${v.address},${v.phone},${v.website}) AS id FROM customers c
      WHERE c.account_status='active' AND ((${actor.kind==='admin'} AND c.id=${v.customerId || null}::uuid) OR (${actor.kind==='customer'} AND lower(c.email)=${email(actor)}))`;
    if(!rows.length)throw new LiveReviewError('Customer unavailable.',404);
    return rows[0];
  }
  if(v.action==='deleteLocation') {
    // Remove only the service location. Retain stand assignments, invoices and history.
    const rows=await sql`WITH removed AS (
      UPDATE businesses b SET status='marketing_removed',local_profile_version=local_profile_version+1
      FROM customers c WHERE b.id=${v.businessId} AND c.id=b.customer_id AND c.account_status='active'
      AND (${actor.kind==='admin'} OR lower(c.email)=${email(actor)}) AND b.local_profile_version=${v.version}
      AND b.status IS DISTINCT FROM 'marketing_removed' RETURNING b.id,b.customer_id
    ), links AS (
      UPDATE google_review_links l SET enabled=false,auto_enabled=false,ai_consent=false,profile_ai_enabled=false,settings_version=settings_version+1
      FROM removed r WHERE l.business_id=r.id AND l.customer_id=r.customer_id RETURNING l.business_id
    ), schedules AS (
      UPDATE local_rank_schedules s SET enabled=false FROM removed r WHERE s.business_id=r.id AND s.customer_id=r.customer_id RETURNING s.business_id
    ), access AS (
      UPDATE marketing_location_access m SET enabled=false FROM removed r WHERE m.business_id=r.id AND m.customer_id=r.customer_id RETURNING m.business_id
    ) SELECT id FROM removed`;
    if(!rows.length)throw new LiveReviewError('Location unavailable or changed. Refresh and try again.',409);
    return rows[0];
  }
  if(v.action==='updateLocation') {
    const rows=await sql`UPDATE businesses b SET business_name=${v.name},address=${v.address},phone=${v.phone},website_url=${v.website},
      local_category=${v.category},local_description=${v.description},local_hours=${v.hours},local_profile_version=local_profile_version+1
      FROM customers c WHERE b.id=${v.businessId} AND c.id=b.customer_id AND c.account_status='active'
      AND (${actor.kind==='admin'} OR lower(c.email)=${email(actor)}) AND b.local_profile_version=${v.version} RETURNING b.id`;
    if(!rows.length)throw new LiveReviewError('Location unavailable or profile changed. Reload before saving.',409);
    return rows[0];
  }
  if(v.action==='advanceListing') {
    const previous=v.state==='approved'?'draft':v.state==='submitted'?'approved':'submitted';
    const rows=await sql`UPDATE local_directory_listings d SET correction_state=${v.state},
      approved_profile_version=b.local_profile_version,version=d.version+1,updated_at=now()
      FROM businesses b,customers c WHERE d.business_id=${v.businessId} AND d.directory=${v.directory}
      AND b.id=d.business_id AND b.customer_id=d.customer_id AND c.id=b.customer_id AND c.account_status='active'
      AND (${actor.kind==='admin'} OR lower(c.email)=${email(actor)}) AND d.version=${v.version} AND d.correction_state=${previous}
      AND d.checked_at IS NOT NULL AND d.notes<>'' AND b.local_profile_version=${v.profileVersion}
      AND (${v.state==='approved'} OR d.approved_profile_version=b.local_profile_version) RETURNING d.id`;
    if(!rows.length)throw new LiveReviewError('Check the listing and add correction notes first. The profile or correction may have changed; reload and review it.',409);
    return rows[0];
  }
  // Ownership is checked inside the write, including on conflict. Reassignment cannot leak a location.
  const rows=await sql`INSERT INTO local_directory_listings (business_id,customer_id,directory,status,listing_url,listed_name,listed_address,listed_phone,notes,listed_website,checked_at)
    SELECT b.id,b.customer_id,${v.directory},${v.status},${v.listingUrl},${v.listedName},${v.listedAddress},${v.listedPhone},${v.notes},${v.listedWebsite},CASE WHEN ${v.checked} THEN now() ELSE NULL END
    FROM businesses b JOIN customers c ON c.id=b.customer_id
    WHERE b.id=${v.businessId} AND c.account_status='active' AND (${actor.kind==='admin'} OR lower(c.email)=${email(actor)})
    AND (${v.version===0} OR EXISTS (SELECT 1 FROM local_directory_listings d WHERE d.business_id=b.id AND d.directory=${v.directory} AND d.version=${v.version}))
    ON CONFLICT (business_id,directory) DO UPDATE SET status=EXCLUDED.status,listing_url=EXCLUDED.listing_url,
    listed_name=EXCLUDED.listed_name,listed_address=EXCLUDED.listed_address,listed_phone=EXCLUDED.listed_phone,notes=EXCLUDED.notes,listed_website=EXCLUDED.listed_website,checked_at=EXCLUDED.checked_at,found_by_scan_at=NULL,correction_state='draft',approved_profile_version=NULL,
    version=local_directory_listings.version+1,updated_at=now()
    WHERE local_directory_listings.version=${v.version} AND local_directory_listings.customer_id=EXCLUDED.customer_id RETURNING id`;
  if(!rows.length)throw new LiveReviewError('Location unavailable or this listing changed. Reload before saving.',409);
  return rows[0];
}
