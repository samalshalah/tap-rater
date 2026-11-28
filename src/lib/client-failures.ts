import {businessOptimizationEnabled} from './business-optimization-feature';
import {describeClientFailure,failureAlertKind,failureAlertSubject,failureAlertTitle,type Failure,type FailureAlertKind} from './client-failure-message';
import {createHash} from 'node:crypto';
import {neon} from '@neondatabase/serverless';
import {sendEmail,buildEmailHtml,getCustomerReplyToEmail} from './email';
const db=()=>neon(process.env.DATABASE_URL||process.env.NEON_DATABASE_URL!);
export const supportAlertRecipient=()=>process.env.SUPPORT_ALERT_EMAIL||getCustomerReplyToEmail();
export function failurePath(value:string){
 try {const path=new URL(value,'https://taprater.com').pathname;
  if(!/^(?:\/account|\/api\/(?:account|activate|checkout|forms|landing-pages|media|setup|site))(?:\/|$)/.test(path))return '/account';
  return path.split('/').map(p=>/^[a-z-]{1,40}$/.test(p)?p:p?'[id]':'').join('/').slice(0,180);
 }catch{return '/account';}
}
export type ClientFailure={customerId?:string;businessId?:string;source:'request'|'browser'|'background';code:string;path:string;status?:number};
export async function recordClientFailure(input:ClientFailure,sql=db()){
 const path=input.source==='background'?'/admin/workers':failurePath(input.path);
 const code=input.code.replace(/[^a-zA-Z0-9_-]/g,'').slice(0,60);
 const fingerprint=createHash('sha256').update([input.customerId||'',input.businessId||'',input.source,code,path,input.status||''].join('|')).digest('hex');
 await sql`INSERT INTO client_failures(fingerprint,customer_id,business_id,source,code,path,http_status)
 VALUES(${fingerprint},${input.customerId||null},${input.businessId||null},${input.source},${code},${path},${input.status||null})
 ON CONFLICT(fingerprint) DO UPDATE SET occurrences=client_failures.occurrences+1,last_seen=now(),resolved_at=NULL`;
}
export async function sendClientFailureAlerts(sql=db(),send=sendEmail){
 // Email only big issues. Everything else stays in the admin dashboard (Admin → Client failures):
 // - background problems that already passed their thresholds (hour-long import failure, repeated draft failures,
 //   failed scheduled tasks, email bounces, provider hold), except routine allowance waits and single scan points;
 // - website errors only when the server failed (5xx) on checkout, or the same server error repeated 3+ times.
 // Browser network blips, sign-in prompts and other 4xx responses never email.
 const rows=await sql`WITH due AS (SELECT id FROM client_failures WHERE resolved_at IS NULL AND code<>'review_ai_allowance'
 AND ((source='background' AND code NOT IN ('heatmap_result')) OR (http_status>=500 AND (path LIKE '/api/checkout%' OR occurrences>=3))) AND (notified_at IS NULL OR (last_seen>notified_at AND notified_at<now()-interval '24 hours')) AND (notification_attempt_at IS NULL OR notification_attempt_at<now()-interval '15 minutes') ORDER BY first_seen LIMIT 30 FOR UPDATE SKIP LOCKED), claimed AS (
 UPDATE client_failures f SET notification_attempt_at=now() FROM due WHERE f.id=due.id RETURNING f.*
 ) SELECT claimed.*,c.email,b.business_name,b.address FROM claimed LEFT JOIN customers c ON c.id=claimed.customer_id LEFT JOIN businesses b ON b.id=claimed.business_id` as Failure[];
 if(!rows.length)return {sent:0};
 const groups=rows.reduce((all,row)=>{const kind=failureAlertKind(row);(all[kind]??=[]).push(row);return all;},{} as Partial<Record<FailureAlertKind,Failure[]>>);
 let sent=0;
 for(const [kind,group] of Object.entries(groups) as [FailureAlertKind,Failure[]][]){
  // Reuse the claimed time bucket on retries to reduce duplicate provider deliveries.
  const key='client-failures-'+createHash('sha256').update(kind+':'+group.map(r=>r.id+':'+(r.notified_at||'first')).sort().join('|')).digest('hex');
  const single=group.length===1?group[0]:null;
  let result;try{result=await send({to:supportAlertRecipient(),subject:failureAlertSubject(kind,group),html:buildEmailHtml({title:failureAlertTitle(kind),body:[...group.map(describeClientFailure),'Status: This alert is active. It is not confirmation that the problem is still happening.'],cta:{label:single?'Review this alert':'Review alerts',url:single?.id?`https://taprater.com/admin/client-failures/${encodeURIComponent(single.id)}`:'https://taprater.com/admin/client-failures'}}),delivery:{messageType:'client_failure_alert',audience:'internal',idempotencyKey:key}});}catch{result={sent:false as const};}
  for(const row of group)await sql`UPDATE client_failures SET notified_at=CASE WHEN ${result.sent} THEN now() ELSE notified_at END,notification_error=${result.sent?null:'Support email failed; queued for retry'} WHERE id=${row.id}`;
  if(result.sent)sent+=group.length;
 }
 return {sent};
}
export async function collectBackgroundFailures(sql=db()){
 const rows=await sql`WITH draft_state AS (
 SELECT b.customer_id,b.id AS business_id,l.draft_error,marketing_location_allowed(b.id) AS allowed,
 (SELECT coalesce(sum(u.units),0) FROM marketing_usage_reservations u WHERE u.business_id=b.id AND u.service='ai' AND u.month=date_trunc('month',now() AT TIME ZONE 'America/New_York')::date)>=a.ai_monthly_limit AS exhausted,
 (l.draft_error LIKE 'Draft generation is queued%' OR l.draft_error LIKE 'Monthly AI allowance exhausted.%') AS waiting
 FROM google_review_links l JOIN businesses b ON b.id=l.business_id LEFT JOIN customer_marketing_access a ON a.customer_id=b.customer_id WHERE l.enabled AND l.ai_consent
 ) SELECT b.customer_id,b.id AS business_id,'review_import' AS code FROM google_review_links l JOIN businesses b ON b.id=l.business_id WHERE l.enabled AND nullif(l.last_error,'') IS NOT NULL
   -- A single failed refresh usually recovers on the next run; alert only when no refresh has worked for an hour.
   AND (l.synced_at IS NULL OR l.synced_at<now()-interval '1 hour')
 UNION SELECT customer_id,business_id,CASE WHEN NOT allowed THEN 'review_access_unavailable' ELSE 'review_ai_allowance' END
 FROM draft_state WHERE nullif(draft_error,'') IS NOT NULL AND (NOT allowed OR exhausted)
 UNION SELECT b.customer_id,a.business_id,'review_'||a.stage FROM review_worker_alerts a JOIN businesses b ON b.id=a.business_id WHERE a.resolved_at IS NULL AND a.stage IN ('import','draft') AND a.failures>=CASE WHEN a.stage='draft' THEN 10 ELSE 3 END AND (b.status IS DISTINCT FROM 'marketing_removed' AND EXISTS(SELECT 1 FROM google_review_links running WHERE running.business_id=b.id AND running.enabled AND (a.stage<>'draft' OR running.ai_consent))) AND (a.stage<>'draft' OR NOT EXISTS(SELECT 1 FROM draft_state d WHERE d.business_id=a.business_id AND (NOT d.allowed OR d.exhausted OR d.waiting)))
 UNION SELECT r.customer_id,r.business_id,'heatmap_result' FROM local_rank_runs r JOIN local_rank_points p ON p.run_id=r.id WHERE p.state IN ('error','failed','uncertain') AND r.created_at>now()-interval '30 days'
 UNION SELECT i.customer_id,i.business_id,'profile_draft' FROM local_issues i JOIN local_issue_drafts d ON d.issue_id=i.id AND d.fingerprint=i.fingerprint WHERE ${businessOptimizationEnabled} AND i.active AND d.status='failed'
 UNION SELECT NULL::uuid,NULL::uuid,'worker_'||name FROM system_worker_health WHERE status='failed'
 UNION SELECT NULL::uuid,NULL::uuid,'heatmap_provider_hold' FROM local_rank_provider WHERE halt_reason IS NOT NULL
 UNION SELECT NULL::uuid,NULL::uuid,'email_delivery' FROM email_deliveries WHERE status IN ('failed','bounced') AND created_at>now()-interval '24 hours' AND message_type IS DISTINCT FROM 'client_failure_alert'`;
 // Review refresh failures keep Google's HTTP status (saved in the link's error text) so the alert shows the cause.
 const importIds=rows.filter(row=>row.code==='review_import').map(row=>row.business_id);
 const statuses=new Map<string,number>();
 if(importIds.length)for(const link of await sql`SELECT business_id,substring(last_error from '\\(Google [a-z_]+ ([0-9]{3})\\)')::int AS status FROM google_review_links WHERE business_id=ANY(${importIds}::uuid[])`)if(link.status)statuses.set(String(link.business_id),Number(link.status));
 for(const row of rows)await recordClientFailure({customerId:row.customer_id,businessId:row.business_id,source:'background',code:row.code,path:'/admin/workers',status:row.code==='review_import'?statuses.get(String(row.business_id)):undefined},sql);
 // Only background health has an authoritative recovery signal. Request failures remain in history.
 await sql`UPDATE client_failures SET resolved_at=now() WHERE source='background' AND resolved_at IS NULL AND last_seen<now()-interval '6 minutes'`;
 return {observed:rows.length};
}
