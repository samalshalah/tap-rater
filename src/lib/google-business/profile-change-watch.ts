import {authorizedLink,clientFor,liveDb,LiveReviewError} from './live-reviews';
import {displayHours} from './client';
import type {ReviewActor} from '../review-workspaces';

/**
 * Profile change watch. Google sometimes edits a business's hours, phone, website or categories on Maps and
 * Search using suggestions from the public, without asking the owner. We compare Google's live version with
 * the owner's (locations.getGoogleUpdated), show what changed, and let the owner put theirs back or keep Google's.
 */
export const watchedFields=['title','phoneNumbers','websiteUri','regularHours','specialHours','categories','storefrontAddress','openInfo','profile'] as const;
type Field=typeof watchedFields[number];
const labels:Record<Field,string>={title:'Business name',phoneNumbers:'Phone',websiteUri:'Website',regularHours:'Opening hours',specialHours:'Holiday hours',categories:'Categories',storefrontAddress:'Address',openInfo:'Open or closed',profile:'Description'};
/** Changing the address can send the business back through Google verification, so that one is fixed in Google. */
export const restorableFields:Field[]=watchedFields.filter(f=>f!=='storefrontAddress');

export type ProfileChange={field:Field;label:string;google:string;ours:string;restorable:boolean};

/** Plain text for one profile field, as the owner would read it. */
export function describeField(field:Field,value:unknown):string{
 const v=(value||{}) as Record<string,any>;
 switch(field){
  case 'title':case 'websiteUri':return typeof value==='string'?value:'';
  case 'phoneNumbers':return [v.primaryPhone,...(v.additionalPhones||[])].filter(Boolean).join(', ');
  case 'regularHours':return displayHours(Array.isArray(v.periods)?v.periods:[]);
  case 'specialHours':return displayHours(Array.isArray(v.specialHourPeriods)?v.specialHourPeriods:[],true);
  case 'categories':return [v.primaryCategory?.displayName,...(v.additionalCategories||[]).map((c:{displayName?:string})=>c?.displayName)].filter(Boolean).join(', ');
  case 'storefrontAddress':return [...(v.addressLines||[]),v.locality,v.administrativeArea,v.postalCode].filter(Boolean).join(', ');
  case 'openInfo':return ({OPEN:'Open',CLOSED_TEMPORARILY:'Temporarily closed',CLOSED_PERMANENTLY:'Permanently closed'} as Record<string,string>)[String(v.status||'')]||'';
  case 'profile':return String(v.description||'');
 }
}

/** The watched top-level fields Google changed, leaving out the owner's own edits that are still being published. */
export function changedFields(diffMask:string[],pendingMask:string[]):Field[]{
 const top=(mask:string[])=>new Set(mask.map(m=>m.split('.')[0]));
 const diff=top(diffMask),pending=top(pendingMask);
 return watchedFields.filter(f=>diff.has(f)&&!pending.has(f));
}

export function profileChanges(fields:Field[],google:Record<string,unknown>,ours:Record<string,unknown>):ProfileChange[]{
 return fields.map(field=>({field,label:labels[field],google:describeField(field,google[field]),ours:describeField(field,ours[field]),restorable:restorableFields.includes(field)}))
  .filter(c=>c.google!==c.ours); // Formatting-only differences are not worth the owner's time.
}

const fingerprintOf=(changes:ProfileChange[])=>JSON.stringify(changes.map(c=>[c.field,c.google]));
const pick=(source:Record<string,unknown>,fields:string[])=>Object.fromEntries(fields.filter(f=>f in source).map(f=>[f,source[f]]));

/** Read-only check of one location. Saves an open change, or clears a stale one. */
export async function checkGoogleUpdates(businessId:string,sql=liveDb(),makeClient=clientFor){
 const link=await authorizedLink({kind:'admin'},businessId,sql);if(!link.enabled)return {changes:0};
 const location=String(link.parent).split('/').slice(-2).join('/');
 const client=await makeClient(String(link.owner));
 const updated=await client.getGoogleUpdated(location,[...watchedFields]);
 const fields=changedFields(updated.diffMask,updated.pendingMask);
 let changes:ProfileChange[]=[],ours:Record<string,unknown>={};
 if(fields.length){ours=await client.getProfileFields(location,fields) as Record<string,unknown>;changes=profileChanges(fields,updated.location,ours);}
 if(!changes.length){
  await sql`INSERT INTO google_profile_changes (business_id,parent,status) VALUES (${businessId},${link.parent},'clear')
   ON CONFLICT (business_id) DO UPDATE SET checked_at=now(),parent=EXCLUDED.parent,status=CASE WHEN google_profile_changes.status='open' THEN 'clear' ELSE google_profile_changes.status END`;
  return {changes:0};
 }
 const used=changes.map(c=>c.field),fingerprint=fingerprintOf(changes);
 await sql`INSERT INTO google_profile_changes (business_id,parent,status,changes,google_values,our_values,fingerprint,detected_at)
  VALUES (${businessId},${link.parent},'open',${JSON.stringify(changes)}::jsonb,${JSON.stringify(pick(updated.location,used))}::jsonb,${JSON.stringify(pick(ours,used))}::jsonb,${fingerprint},now())
  ON CONFLICT (business_id) DO UPDATE SET checked_at=now(),parent=EXCLUDED.parent,changes=EXCLUDED.changes,google_values=EXCLUDED.google_values,our_values=EXCLUDED.our_values,
   status='open',resolved_at=NULL,resolved_by=NULL,
   detected_at=CASE WHEN google_profile_changes.status='open' AND google_profile_changes.fingerprint=EXCLUDED.fingerprint THEN google_profile_changes.detected_at ELSE now() END,
   fingerprint=EXCLUDED.fingerprint
  -- The owner already decided on this exact change: kept Google's (forever), or put theirs back (Google gets 3 days to apply it).
  WHERE NOT (google_profile_changes.fingerprint=EXCLUDED.fingerprint AND (google_profile_changes.status='accepted' OR (google_profile_changes.status='restored' AND google_profile_changes.resolved_at>now()-interval '3 days')))`;
 return {changes:changes.length};
}

/** The open change for a location, or null. Never breaks the profile page. */
export async function openGoogleUpdate(businessId:string,parent:string,sql=liveDb()){
 try{
  const rows=await sql`SELECT changes,detected_at,fingerprint FROM google_profile_changes WHERE business_id=${businessId} AND parent=${parent} AND status='open'`;
  return rows[0]?{changes:rows[0].changes as ProfileChange[],detectedAt:rows[0].detected_at,fingerprint:String(rows[0].fingerprint)}:null;
 }catch{return null;}
}

/** Owner's choice: put their own values back on Google, or keep Google's. Writes to Google only on this click. */
export async function resolveGoogleUpdate(actor:ReviewActor,businessId:string,choice:'restore'|'accept',fingerprint:string,sql=liveDb(),makeClient=clientFor){
 const link=await authorizedLink(actor,businessId,sql);if(!link.enabled)throw new LiveReviewError('Google access is stopped.');
 const rows=await sql`SELECT changes,google_values,our_values FROM google_profile_changes WHERE business_id=${businessId} AND parent=${link.parent} AND status='open' AND fingerprint=${fingerprint}`;
 if(!rows[0])throw new LiveReviewError('This Google change was already handled or has changed. Reload the page.',409);
 const changes=rows[0].changes as ProfileChange[];
 // The address is never written from Tap Rater: Google may ask the owner to verify the business again.
 const fields=changes.filter(c=>c.restorable).map(c=>c.field);
 if(choice==='restore'&&!fields.length)throw new LiveReviewError('Change the address in Google Business Profile. Tap Rater does not change addresses because Google may ask you to verify again.',400);
 const values=(choice==='restore'?rows[0].our_values:rows[0].google_values) as Record<string,unknown>;
 const location=String(link.parent).split('/').slice(-2).join('/');
 // Keeping Google's version saves it as the owner's own, so it stops showing as a difference.
 if(fields.length)await (await makeClient(String(link.owner))).updateProfile(location,pick(values,fields),fields);
 await sql`UPDATE google_profile_changes SET status=${choice==='restore'?'restored':'accepted'},resolved_at=now(),resolved_by=${actor.kind==='customer'?actor.email:'admin'} WHERE business_id=${businessId} AND status='open' AND fingerprint=${fingerprint}`;
 return {resolved:choice,fields};
}
