import {liveDb} from '../google-business/live-review-core';
import {decryptGoogleSecret} from '../google-business/token-vault';
import {createFacebookClient,facebookConfig,FacebookError,type FacebookClient} from './client';
import {tokenContext} from './connect';
import {facebookChanges,facebookHash,facebookManagedFromProfile,facebookUpdate} from './mapping';

type Sql=ReturnType<typeof liveDb>;
const message=(e:unknown)=>(e instanceof Error?e.message:'Facebook did not respond.').slice(0,500);
const missingTables=(e:unknown)=>/relation "facebook_page/i.test(message(e));

/**
 * One Facebook pass (every 15 minutes): for each connected Page with sync on, send Google's phone, website and
 * hours where they differ. Facebook updates only the fields sent, so the rest of the Page is untouched.
 * An edit made on Facebook after Tap Rater's last send is left alone until Google's details change.
 * Writes happen only when FACEBOOK_WRITES_ENABLED is "true"; otherwise changes are only listed.
 */
export async function runFacebookSync(sql:Sql=liveDb(),deps:{client?:FacebookClient;now?:()=>number}={}){
 const config=deps.client?.config||facebookConfig();
 if(!config)return {status:'not_configured'};
 const now=deps.now||Date.now,deadline=now()+40_000;
 try{await sql`UPDATE facebook_pages_state SET last_run_at=now() WHERE id`;}
 catch(e){if(missingTables(e))return {status:'tables_missing'};throw e;}
 const client=deps.client||createFacebookClient(config,{log:entry=>sql`INSERT INTO facebook_page_requests (method,path,status,fb_trace_id,error) VALUES (${entry.method},${entry.path},${entry.status},${entry.traceId},${entry.error})`.then(()=>undefined)});
 let checked=0,sent=0;
 try{
  await sql`DELETE FROM facebook_page_requests WHERE created_at<now()-interval '7 days'`;
  await sql`DELETE FROM facebook_page_choices WHERE created_at<now()-interval '30 minutes'`;
  // Same source as the Listings page: saved Tap Rater values first, then Google.
  const rows=await sql`SELECT f.business_id,f.page_id,f.page_token,f.last_pushed_hash,
    coalesce(nullif(trim(b.phone),''),p.observed->>'phone') AS phone,coalesce(nullif(trim(b.website_url),''),p.observed->>'website') AS website,
    coalesce(nullif(trim(b.local_hours),''),p.observed->>'hours') AS hours
   FROM facebook_pages f JOIN businesses b ON b.id=f.business_id JOIN customers c ON c.id=b.customer_id AND c.account_status='active'
   LEFT JOIN google_review_links l ON l.business_id=b.id
   LEFT JOIN google_profile_drafts p ON p.business_id=b.id AND p.parent=l.parent AND p.google_subject=l.google_subject
   WHERE f.sync_enabled AND f.sync_status<>'reconnect' ORDER BY f.last_read_at NULLS FIRST LIMIT 50`;
  for(const row of rows){
   if(now()>deadline)break;
   const businessId=String(row.business_id),pageId=String(row.page_id);
   try{
    const token=decryptGoogleSecret(String(row.page_token),tokenContext(businessId,pageId));
    const page=await client.page(pageId,token);
    const {fields:desired,hoursNote}=facebookManagedFromProfile({phone:row.phone,website:row.website,hours:row.hours});
    const changes=facebookChanges(desired,page),hash=facebookHash(desired);
    const detail={hoursNote,pending:changes};
    const status=!changes.length?'in_sync'
     :row.last_pushed_hash===hash?'changed_on_facebook'   // Facebook was edited after Tap Rater's last send; Google hasn't changed since.
     :!config.writesEnabled?'ready_to_send':'send';
    if(status==='send')await client.updatePage(pageId,token,facebookUpdate(desired,changes));
    await sql`UPDATE facebook_pages SET page_name=coalesce(nullif(${page.name||''},''),page_name),page_link=coalesce(nullif(${page.link||''},''),page_link),
     sync_status=${status==='send'?'in_sync':status},detail=${JSON.stringify(status==='send'?{...detail,pending:[],sent:changes}:detail)}::jsonb,
     last_pushed_hash=CASE WHEN ${status==='send'||status==='in_sync'} THEN ${hash} ELSE last_pushed_hash END,
     last_pushed_at=CASE WHEN ${status==='send'} THEN now() ELSE last_pushed_at END,
     last_error=NULL,last_error_at=NULL,last_read_at=now(),updated_at=now() WHERE business_id=${businessId}::uuid AND page_id=${pageId}`;
    checked++;if(status==='send')sent++;
   }catch(e){
    // Error 190: the token expired or the client removed Tap Rater on Facebook. Stop until they reconnect.
    const status=e instanceof FacebookError&&e.tokenInvalid?'reconnect':'error';
    await sql`UPDATE facebook_pages SET sync_status=${status},last_error=${message(e)},last_error_at=now(),last_read_at=now(),updated_at=now() WHERE business_id=${businessId}::uuid AND page_id=${pageId}`;
   }
  }
  await sql`UPDATE facebook_pages_state SET last_error=NULL WHERE id`;
  return {status:'ok',checked,sent};
 }catch(e){
  try{await sql`UPDATE facebook_pages_state SET last_error=${message(e)},last_error_at=now() WHERE id`;}catch{/* Keep the original error. */}
  throw e;
 }
}
