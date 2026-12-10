import {liveDb} from '../google-business/live-review-core';
import {facebookConfig} from './client';

type Sql=ReturnType<typeof liveDb>;

/** Workers & Health: Facebook app settings, Graph API errors and every connected Page. Never throws. */
export async function facebookPagesHealth(sql:Sql=liveDb(),env:Record<string,string|undefined>=process.env){
 const config=facebookConfig(env);
 const base={configured:Boolean(config),writesEnabled:Boolean(config?.writesEnabled),appId:config?.appId||String(env.FACEBOOK_APP_ID||'').trim()||null};
 try{
  const [[state],[requests],pages]=await Promise.all([
   sql`SELECT last_run_at,last_error,last_error_at FROM facebook_pages_state WHERE id`,
   sql`SELECT count(*) FILTER (WHERE status>=400 AND created_at>now()-interval '24 hours')::int AS errors_day,
     count(*) FILTER (WHERE created_at>now()-interval '24 hours')::int AS calls_day,
     (SELECT jsonb_build_object('at',created_at,'status',status,'path',path,'error',error) FROM facebook_page_requests WHERE status>=400 ORDER BY created_at DESC LIMIT 1) AS last_failure
    FROM facebook_page_requests`,
   sql`SELECT f.business_id,f.page_id,f.page_name,f.page_link,f.sync_enabled,f.sync_status,f.last_read_at,f.last_pushed_at,f.last_error,f.last_error_at,f.detail,b.business_name
    FROM facebook_pages f JOIN businesses b ON b.id=f.business_id ORDER BY b.business_name LIMIT 500`,
  ]);
  return {...base,tablesReady:true,state:state||null,requests:requests||null,pages};
 }catch{
  return {...base,tablesReady:false,state:null,requests:null,pages:[]};
 }
}
export type FacebookPagesHealth=Awaited<ReturnType<typeof facebookPagesHealth>>;

/** Admin: pause or resume sending to one connected Page. Connecting and disconnecting stay with the client. */
export async function setFacebookSync(businessId:string,enabled:boolean,sql:Sql=liveDb()){
 const rows=await sql`UPDATE facebook_pages SET sync_enabled=${enabled},updated_at=now() WHERE business_id=${businessId}::uuid RETURNING page_id`;
 if(!rows.length)throw new Error('This Page is no longer connected. Refresh and try again.');
 return {ok:true};
}
