import {publishProfile} from './profile-publishing';
import {openGoogleUpdate} from './profile-change-watch';
import {z} from 'zod';
import {authorizedLink,clientFor,liveDb,LiveReviewError} from './live-reviews';
import {metricNames,profileFields,reportingRange,summarizePerformance} from './profile-data';
import type {ReviewActor} from '../review-workspaces';
export const profileMutation=z.discriminatedUnion('action',[
 z.object({action:z.literal('publish'),businessId:z.string().uuid(),version:z.number().int().positive(),draft:profileFields,confirmPublish:z.literal(true)}).strict(),
 z.object({action:z.literal('checkPublish'),businessId:z.string().uuid()}).strict(),
 z.object({action:z.literal('refresh'),businessId:z.string().uuid()}).strict(),
 z.object({action:z.literal('save'),businessId:z.string().uuid(),version:z.number().int().positive(),draft:profileFields}).strict()
]);
export async function profileSnapshot(actor:ReviewActor,businessId:string,sql=liveDb()){
 const link=await authorizedLink(actor,businessId,sql);if(!link.enabled)throw new LiveReviewError('Google access is stopped.');
 const rows=await sql`SELECT observed,draft,version,synced_at,updated_at,publish_state,submitted_at FROM google_profile_drafts WHERE business_id=${businessId} AND parent=${link.parent} AND google_subject=${link.google_subject}`;
 return {profile:rows[0]||null,googleUpdate:await openGoogleUpdate(businessId,String(link.parent),sql)};
}
export async function mutateProfile(actor:ReviewActor,input:z.infer<typeof profileMutation>,sql=liveDb(),makeClient=clientFor){
 if(input.action==='publish'||input.action==='checkPublish')return publishProfile(actor,input,sql,makeClient);
 const link=await authorizedLink(actor,input.businessId,sql);if(!link.enabled)throw new LiveReviewError('Google access is stopped.');
 if(input.action==='save'){
  const rows=await sql`UPDATE google_profile_drafts p SET draft=${JSON.stringify(input.draft)}::jsonb,version=p.version+1,updated_at=now()
   FROM google_review_links l JOIN businesses b ON b.id=l.business_id JOIN customers c ON c.id=b.customer_id
   WHERE p.business_id=${input.businessId} AND p.version=${input.version} AND p.publish_state NOT IN ('publishing','uncertain') AND p.parent=${link.parent} AND p.google_subject=${link.google_subject}
   AND l.business_id=p.business_id AND l.parent=p.parent AND l.google_subject=p.google_subject AND l.enabled AND c.account_status='active'
   AND (${actor.kind==='admin'} OR lower(c.email)=${actor.kind==='customer'?actor.email.toLowerCase():''}) RETURNING p.version`;
  if(!rows.length)throw new LiveReviewError('This location changed. Reload before saving your draft.');return {saved:true,published:false};
 }
 const client=await makeClient(String(link.owner));const observed=await client.getProfile(String(link.parent).split('/').slice(-2).join('/'));
 observed.details=await client.getBusinessDetails(String(link.parent));
 const rows=await sql`INSERT INTO google_profile_drafts (business_id,parent,google_subject,observed)
 SELECT l.business_id,l.parent,l.google_subject,${JSON.stringify(observed)}::jsonb FROM google_review_links l JOIN businesses b ON b.id=l.business_id JOIN customers c ON c.id=b.customer_id
 WHERE l.business_id=${input.businessId} AND l.parent=${link.parent} AND l.google_subject=${link.google_subject} AND l.enabled AND c.account_status='active'
 AND (${actor.kind==='admin'} OR lower(c.email)=${actor.kind==='customer'?actor.email.toLowerCase():''})
 ON CONFLICT (business_id) DO UPDATE SET observed=EXCLUDED.observed || jsonb_build_object('details',coalesce(google_profile_drafts.observed->'details','{}'::jsonb) || coalesce(EXCLUDED.observed->'details','{}'::jsonb)),synced_at=now(),version=google_profile_drafts.version+1
 WHERE google_profile_drafts.publish_state NOT IN ('publishing','uncertain') AND google_profile_drafts.parent=EXCLUDED.parent AND google_profile_drafts.google_subject=EXCLUDED.google_subject RETURNING version`;
 if(!rows.length)throw new LiveReviewError('The Google assignment changed. Ask Tap Rater to check this location.');
 return {refreshed:true,published:false};
}
export const performanceRanges=[7,28,90,180,365] as const;
/** Google returns about 18 months of daily data; older days come from Tap Rater's saved history. */
const GOOGLE_HISTORY_DAYS=540;
export function liveHistoryStart(range:{start:string;end:string}){const earliest=new Date(Date.parse(range.end+'T00:00:00Z')-GOOGLE_HISTORY_DAYS*86_400_000).toISOString().slice(0,10);return range.start>earliest?range.start:earliest;}
type RawPerformance=Awaited<ReturnType<Awaited<ReturnType<typeof clientFor>>['getPerformance']>>;
export function dailyValues(raw:RawPerformance){return raw.multiDailyMetricTimeSeries.flatMap(x=>x.dailyMetricTimeSeries).flatMap(s=>s.timeSeries.datedValues.filter(p=>p.value!==undefined).map(p=>({metric:s.dailyMetric,day:`${p.date.year}-${String(p.date.month).padStart(2,'0')}-${String(p.date.day).padStart(2,'0')}`,value:Number(p.value)})));}
export function performanceFromRows(rows:{metric:string;day:string;value:number}[]):RawPerformance{
 return {multiDailyMetricTimeSeries:[{dailyMetricTimeSeries:metricNames.map(metric=>({dailyMetric:metric,timeSeries:{datedValues:rows.filter(r=>r.metric===metric).map(r=>{const [year,month,day]=String(r.day).slice(0,10).split('-').map(Number);return {date:{year,month,day},value:String(r.value)};})}}))}]};
}
/** Saves daily Google numbers so reports can reach back 24 months. */
export async function saveDailyMetrics(businessId:string,values:{metric:string;day:string;value:number}[],sql=liveDb()){
 if(!values.length)return;
 await sql`INSERT INTO google_profile_metrics_daily (business_id,metric,day,value)
  SELECT ${businessId}::uuid,v.metric,v.day::date,v.value FROM jsonb_to_recordset(${JSON.stringify(values)}::jsonb) AS v(metric text,day text,value integer)
  ON CONFLICT (business_id,metric,day) DO UPDATE SET value=EXCLUDED.value,fetched_at=now()`;
}
export async function locationPerformance(actor:ReviewActor,businessId:string,days:number,sql=liveDb(),makeClient=clientFor){
 if(!(performanceRanges as readonly number[]).includes(days))throw new LiveReviewError('Choose 7, 28 or 90 days, 6 months or 12 months.',400);
 const link=await authorizedLink(actor,businessId,sql);if(!link.enabled)throw new LiveReviewError('Google access is stopped.');
 const range=reportingRange(days),client=await makeClient(String(link.owner));
 const raw=await client.getPerformance(String(link.parent).split('/').slice(-2).join('/'),liveHistoryStart(range),range.end);
 const current=await authorizedLink(actor,businessId,sql);
 if(!current.enabled||current.parent!==link.parent||current.google_subject!==link.google_subject)throw new LiveReviewError('The Google assignment changed. Reload this location.');
 let source:RawPerformance=raw,historyFrom:string|null=null;
 try{
  await saveDailyMetrics(businessId,dailyValues(raw),sql);
  const rows=await sql`SELECT metric,day::text AS day,value FROM google_profile_metrics_daily WHERE business_id=${businessId} AND day BETWEEN ${range.start}::date AND ${range.end}::date` as {metric:string;day:string;value:number}[];
  if(rows.length){source=performanceFromRows(rows);historyFrom=rows.reduce((min,r)=>r.day<min?r.day:min,rows[0].day);}
 }catch{/* Saved history unavailable: show Google's live numbers only. */}
 return {range,metrics:summarizePerformance(source,range),fetchedAt:new Date().toISOString(),historyFrom};
}
/** Daily capture for every connected location (runs only while Google Profile tools are on). */
export async function captureRecentMetrics(businessId:string,sql=liveDb(),makeClient=clientFor){
 const link=await authorizedLink({kind:'admin'},businessId,sql);if(!link.enabled)return {saved:0};
 const range=reportingRange(10),raw=await (await makeClient(String(link.owner))).getPerformance(String(link.parent).split('/').slice(-2).join('/'),range.start,range.end);
 const values=dailyValues(raw);await saveDailyMetrics(businessId,values,sql);return {saved:values.length};
}

export async function searchCategories(actor:ReviewActor,businessId:string,query:string,pageToken='',sql=liveDb(),makeClient=clientFor){
 if(query.length>100||/[\r\n=<>"\\]/.test(query)||pageToken.length>2048)throw new LiveReviewError('Check the category search.',400);
 const link=await authorizedLink(actor,businessId,sql);if(!link.enabled)throw new LiveReviewError('Google access is stopped.');
 const rows=await sql`SELECT observed FROM google_profile_drafts WHERE business_id=${businessId} AND parent=${link.parent} AND google_subject=${link.google_subject}`;
 const country=rows[0]?.observed?.details?.country;
 if(typeof country!=='string'||!/^[A-Z]{2}$/.test(country))throw new LiveReviewError('Refresh this location from Google to load its country before choosing categories.',400);
 const client=await makeClient(String(link.owner));const result=await client.listCategories(country,query.trim(),pageToken);
 const current=await authorizedLink(actor,businessId,sql);
 if(!current.enabled||current.parent!==link.parent||current.google_subject!==link.google_subject)throw new LiveReviewError('The Google assignment changed. Reload this location.');
 return result;
}
