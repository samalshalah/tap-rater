import {liveDb} from '../google-business/live-review-core';
import {appleBusinessConfig,appleEnvironments} from './client';

type Sql = ReturnType<typeof liveDb>;

export const appleSyncLabels:Record<string,string>={
 not_linked:'Not linked',linked:'Linked, sync off',in_sync:'Matches Google',ready_to_send:'Ready to send (updates off)',
 send:'Sending',sent:'Sent, Apple reviewing',waiting_on_apple:'Waiting on Apple',changed_on_apple:'Changed on Apple',
 rejected:'Rejected by Apple',error:'Error',
};

/** Workers & Health: Apple Business configuration, API errors and every shared location. Never throws. */
export async function appleBusinessHealth(sql:Sql=liveDb(),env:Record<string,string|undefined>=process.env){
 const config=appleBusinessConfig(env);
 const base={
  configured:Boolean(config),
  environment:config?appleEnvironments[config.apiUrl]:null,
  writesEnabled:Boolean(config?.writesEnabled),
  partnerOrgId:config?.partnerOrgId||String(env.APPLE_BUSINESS_PARTNER_ORG_ID||'').trim()||null,
 };
 try{
  const [[state],[requests],orgs,locations,businesses]=await Promise.all([
   sql`SELECT last_run_at,last_token_ok_at,last_error,last_error_at FROM apple_business_state WHERE id`,
   sql`SELECT count(*) FILTER (WHERE status BETWEEN 400 AND 499 AND created_at>now()-interval '1 hour')::int AS errors_4xx_hour,
     count(*) FILTER (WHERE status>=500 AND created_at>now()-interval '24 hours')::int AS errors_5xx_day,
     count(*) FILTER (WHERE created_at>now()-interval '24 hours')::int AS calls_day,
     (SELECT jsonb_build_object('at',created_at,'status',status,'path',path,'error',error) FROM apple_business_requests WHERE status>=400 ORDER BY created_at DESC LIMIT 1) AS last_failure
    FROM apple_business_requests`,
   sql`SELECT apple_org_id,legal_name,state,features,last_seen_at,notifications_checked_at FROM apple_business_orgs ORDER BY legal_name`,
   sql`SELECT a.apple_org_id,a.apple_location_id,a.apple_name,a.apple_address,a.apple_phone,a.state,a.sync_enabled,a.sync_status,a.place_card_url,
     a.last_read_at,a.last_pushed_at,a.last_error,a.last_error_at,a.feedback,a.business_id,b.business_name,o.legal_name
    FROM apple_business_locations a JOIN apple_business_orgs o ON o.apple_org_id=a.apple_org_id LEFT JOIN businesses b ON b.id=a.business_id
    ORDER BY (a.business_id IS NULL),o.legal_name,a.apple_name LIMIT 500`,
   sql`SELECT b.id,b.business_name,b.phone,b.address FROM businesses b JOIN customers c ON c.id=b.customer_id
    WHERE c.account_status='active' AND marketing_location_allowed(b.id)
     AND NOT EXISTS(SELECT 1 FROM apple_business_locations a WHERE a.business_id=b.id) ORDER BY b.business_name LIMIT 500`,
  ]);
  return {...base,tablesReady:true,state:state||null,requests:requests||null,orgs,locations,businesses};
 }catch{
  return {...base,tablesReady:false,state:null,requests:null,orgs:[],locations:[],businesses:[]};
 }
}
export type AppleBusinessHealth = Awaited<ReturnType<typeof appleBusinessHealth>>;

/** Link a shared Apple location to a Tap Rater location, unlink it, or turn sending on or off. */
export async function updateAppleLink(input:{action:'link';appleOrgId:string;appleLocationId:string;businessId:string}|{action:'unlink'|'syncOn'|'syncOff';appleOrgId:string;appleLocationId:string},sql:Sql=liveDb()){
 const key={org:input.appleOrgId,id:input.appleLocationId};
 const rows=input.action==='link'
  ? await sql`UPDATE apple_business_locations SET business_id=${input.businessId}::uuid,sync_enabled=false,sync_status='linked',last_pushed_hash=NULL,last_error=NULL,last_error_at=NULL,updated_at=now()
     WHERE apple_org_id=${key.org} AND apple_location_id=${key.id} AND business_id IS NULL
      AND EXISTS(SELECT 1 FROM businesses b JOIN customers c ON c.id=b.customer_id WHERE b.id=${input.businessId}::uuid AND c.account_status='active')
      AND NOT EXISTS(SELECT 1 FROM apple_business_locations other WHERE other.business_id=${input.businessId}::uuid) RETURNING apple_location_id`
  : input.action==='unlink'
  ? await sql`UPDATE apple_business_locations SET business_id=NULL,sync_enabled=false,sync_status='not_linked',last_pushed_hash=NULL,updated_at=now()
     WHERE apple_org_id=${key.org} AND apple_location_id=${key.id} RETURNING apple_location_id`
  : await sql`UPDATE apple_business_locations SET sync_enabled=${input.action==='syncOn'},sync_status=CASE WHEN ${input.action==='syncOn'} THEN sync_status ELSE 'linked' END,updated_at=now()
     WHERE apple_org_id=${key.org} AND apple_location_id=${key.id} AND business_id IS NOT NULL RETURNING apple_location_id`;
 if(!rows.length)throw new Error(input.action==='link'?'That location is already linked, or the Tap Rater location is linked to another Apple location.':'This Apple location changed. Refresh and try again.');
 return {ok:true};
}
