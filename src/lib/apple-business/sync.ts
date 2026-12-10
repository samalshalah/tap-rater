import {liveDb} from '../google-business/live-review-core';
import {AppleBusinessError,appleBusinessConfig,createAppleBusinessClient,type AppleBusinessClient,type AppleLocation} from './client';
import {appleAddress,appleName,changedFields,managedFromProfile,managedHash,managedOnApple,mergeManaged} from './mapping';

type Sql = ReturnType<typeof liveDb>;
const message=(e:unknown)=>(e instanceof Error?e.message:'Apple did not respond.').slice(0,500);
const missingTables=(e:unknown)=>/apple_business_[a-z_]+" does not exist|relation "apple_business/i.test(message(e));

/**
 * One Apple Business pass (runs every 15 minutes, Apple's suggested notification poll):
 * 1. find client organizations and locations shared with Tap Rater,
 * 2. for linked locations with sync on, send Google's hours, phone and website where they differ,
 * 3. read Apple's notifications to record PUBLISHED / REJECTED results and their feedback.
 * Writes happen only when APPLE_BUSINESS_WRITES_ENABLED is "true"; otherwise changes are only listed.
 */
export async function runAppleBusinessSync(sql:Sql=liveDb(),deps:{client?:AppleBusinessClient;now?:()=>number}={}){
 const config=deps.client?.config||appleBusinessConfig();
 if(!config)return {status:'not_configured'};
 const now=deps.now||Date.now,deadline=now()+40_000;
 try{await sql`UPDATE apple_business_state SET last_run_at=now() WHERE id`;}
 catch(e){if(missingTables(e))return {status:'tables_missing'};throw e;}
 const client=deps.client||createAppleBusinessClient(config,{log:entry=>sql`INSERT INTO apple_business_requests (method,path,status,apple_request_id,error) VALUES (${entry.method},${entry.path},${entry.status},${entry.requestId},${entry.error})`.then(()=>undefined)});
 let synced=0,submitted=0;
 try{
  await sql`DELETE FROM apple_business_requests WHERE created_at<now()-interval '7 days'`;
  // 1. Discovery.
  const access=await client.delegatedAccess();
  await sql`UPDATE apple_business_state SET last_token_ok_at=now(),last_error=NULL WHERE id`;
  for(const entry of access){
   const orgId=String(entry.orgDetails?.orgId||'');if(!orgId)continue;
   const features=[...new Set((entry.granularAccess||[]).map(g=>String(g.feature)))];
   await sql`INSERT INTO apple_business_orgs (apple_org_id,legal_name,state,features,last_seen_at) VALUES (${orgId},${entry.orgDetails.legalName||''},${entry.orgDetails.state||''},${features},now())
    ON CONFLICT (apple_org_id) DO UPDATE SET legal_name=EXCLUDED.legal_name,state=EXCLUDED.state,features=EXCLUDED.features,last_seen_at=now()`;
   if(entry.orgDetails.state!=='ACTIVE'||!features.includes('LOCATIONS')||now()>deadline)continue;
   for(const location of await client.locations(orgId)){
    await sql`INSERT INTO apple_business_locations (apple_org_id,apple_location_id,apple_brand_id,apple_name,apple_address,apple_phone,state,etag,place_card_url,sync_status,last_read_at)
     VALUES (${orgId},${location.id},${String(location.locationDetails?.brandId||'')},${appleName(location)},${appleAddress(location)},${managedOnApple(location).phone||''},${location.state||''},${location.etag||''},${location.placeCardUrl||''},'not_linked',now())
     ON CONFLICT (apple_org_id,apple_location_id) DO UPDATE SET apple_brand_id=EXCLUDED.apple_brand_id,apple_name=EXCLUDED.apple_name,apple_address=EXCLUDED.apple_address,apple_phone=EXCLUDED.apple_phone,
      state=EXCLUDED.state,etag=EXCLUDED.etag,place_card_url=coalesce(nullif(EXCLUDED.place_card_url,''),apple_business_locations.place_card_url),last_read_at=now(),updated_at=now()`;
   }
  }
  // 2. Send Google details to linked locations. Same source as the Listings page: saved Tap Rater values first, then Google.
  const linked=await sql`SELECT a.apple_org_id,a.apple_location_id,a.state,a.last_pushed_hash,
    coalesce(nullif(trim(b.phone),''),p.observed->>'phone') AS phone,coalesce(nullif(trim(b.website_url),''),p.observed->>'website') AS website,
    coalesce(nullif(trim(b.local_hours),''),p.observed->>'hours') AS hours
   FROM apple_business_locations a JOIN apple_business_orgs o ON o.apple_org_id=a.apple_org_id AND o.state='ACTIVE'
   JOIN businesses b ON b.id=a.business_id JOIN customers c ON c.id=b.customer_id AND c.account_status='active'
   LEFT JOIN google_review_links l ON l.business_id=b.id
   LEFT JOIN google_profile_drafts p ON p.business_id=b.id AND p.parent=l.parent AND p.google_subject=l.google_subject
   WHERE a.sync_enabled ORDER BY a.last_pushed_at NULLS FIRST LIMIT 50`;
  for(const row of linked){
   if(now()>deadline)break;
   const key={org:String(row.apple_org_id),id:String(row.apple_location_id)};
   try{
    const current=await client.location(key.org,key.id);
    const {fields:desired,hoursNote}=managedFromProfile({phone:row.phone,website:row.website,hours:row.hours});
    const changes=changedFields(desired,managedOnApple(current));
    const hash=managedHash(desired);
    const note={hoursNote,pending:changes};
    const appleState=String(current.state||'');
    const status=['SUBMITTED','PROCESSING'].includes(appleState)?'waiting_on_apple'   // Never stack a second update on one Apple is reviewing.
     :['FAILED','REJECTED'].includes(appleState)?'rejected'                         // A person reads Apple's feedback first.
     :!changes.length?'in_sync'
     :row.last_pushed_hash===hash?'changed_on_apple'          // Apple was edited after Tap Rater's last send; Google hasn't changed since.
     :!config.writesEnabled?'ready_to_send':'send';
    if(status!=='send'){
     await sql`UPDATE apple_business_locations SET state=${current.state||''},etag=${current.etag||''},sync_status=${status},feedback=${JSON.stringify(note)}::jsonb,
      last_pushed_hash=CASE WHEN ${status==='in_sync'} THEN ${hash} ELSE last_pushed_hash END,last_read_at=now(),updated_at=now()
      WHERE apple_org_id=${key.org} AND apple_location_id=${key.id}`;
     synced++;continue;
    }
    // If-Match with the version just read: if anyone changes the location in between, Apple answers 412 and nothing is overwritten.
    const saved=await client.updateLocation(key.org,mergeManaged(current,desired,changes),String(current.etag));
    await sql`UPDATE apple_business_locations SET state=${saved.state||'SUBMITTED'},etag=${saved.etag||''},sync_status='sent',last_pushed_at=now(),last_pushed_hash=${hash},
     feedback=${JSON.stringify({...note,sent:changes})}::jsonb,last_error=NULL,last_error_at=NULL,updated_at=now() WHERE apple_org_id=${key.org} AND apple_location_id=${key.id}`;
    submitted++;synced++;
   }catch(e){
    const status=e instanceof AppleBusinessError&&e.status===412?'changed_on_apple':'error';
    await sql`UPDATE apple_business_locations SET sync_status=${status},last_error=${message(e)},last_error_at=now(),updated_at=now() WHERE apple_org_id=${key.org} AND apple_location_id=${key.id}`;
   }
  }
  // 3. Apple's results for sent locations.
  const orgs=await sql`SELECT o.apple_org_id,o.notifications_checked_at FROM apple_business_orgs o WHERE o.state='ACTIVE'
   AND EXISTS(SELECT 1 FROM apple_business_locations a WHERE a.apple_org_id=o.apple_org_id AND a.business_id IS NOT NULL)`;
  for(const org of orgs){
   if(now()>deadline)break;
   const started=new Date(now());
   const since=org.notifications_checked_at?new Date(new Date(org.notifications_checked_at).getTime()-5*60_000):new Date(now()-24*3600_000);
   for(const n of await client.notifications(String(org.apple_org_id),since)){
    if(n.resourceDetails?.resourceType!=='LOCATION')continue;
    const state=String(n.resourceDetails.state||'');
    const failed=['FAILED','REJECTED'].includes(state)||['VALIDATION_FAILURE','PROCESSING_FAILURE'].includes(n.type);
    let detail:unknown=null;
    if(failed&&n.feedbackUrl){try{detail=await client.feedback(n.feedbackUrl);}catch{/* The notification itself is still recorded. */}}
    await sql`UPDATE apple_business_locations SET state=coalesce(nullif(${state},''),state),
     sync_status=CASE WHEN ${failed} THEN 'rejected' WHEN ${state==='PUBLISHED'} AND sync_status='sent' THEN 'in_sync' ELSE sync_status END,
     last_error=CASE WHEN ${failed} THEN ${`Apple ${n.type.toLowerCase().replace(/_/g,' ')}${state?` (${state})`:''}`} WHEN ${state==='PUBLISHED'} THEN NULL ELSE last_error END,
     last_error_at=CASE WHEN ${failed} THEN now() WHEN ${state==='PUBLISHED'} THEN NULL ELSE last_error_at END,
     feedback=CASE WHEN ${failed} THEN coalesce(feedback,'{}'::jsonb)||jsonb_build_object('apple',${JSON.stringify(detail)}::jsonb) ELSE feedback END,updated_at=now()
     WHERE apple_org_id=${String(org.apple_org_id)} AND apple_location_id=${n.resourceDetails.resourceId}
      AND (${!n.resourceDetails.etag} OR etag=${n.resourceDetails.etag||''})`;
   }
   await sql`UPDATE apple_business_orgs SET notifications_checked_at=${started.toISOString()}::timestamptz WHERE apple_org_id=${String(org.apple_org_id)}`;
  }
  return {status:'ok',synced,submitted};
 }catch(e){
  try{await sql`UPDATE apple_business_state SET last_error=${message(e)},last_error_at=now() WHERE id`;}catch{/* Keep the original error. */}
  throw e;
 }
}
