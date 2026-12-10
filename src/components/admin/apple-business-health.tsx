'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {AdminAlert,AdminBadge,AdminButton,AdminDataTable,AdminSelect,AdminSummaryCard} from './admin-ui';
import {appleSyncLabels} from '@/lib/apple-business/labels';
import type {AppleBusinessHealth} from '@/lib/apple-business/admin';

const date=(v:unknown)=>v?new Date(String(v)).toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'Never';
const tone=(status:string)=>/rejected|error|changed_on_apple/.test(status)?'warning':/in_sync|sent/.test(status)?'success':'neutral';

/** Apple Business (Apple Maps) connection: setup, API health and the locations clients shared with Tap Rater. */
export function AppleBusinessHealthPanel({data}:{data:AppleBusinessHealth}){
 const router=useRouter(),[busy,setBusy]=useState(''),[error,setError]=useState(''),[choice,setChoice]=useState<Record<string,string>>({});
 async function act(body:Record<string,string>){
  const key=body.appleOrgId+':'+body.appleLocationId;setBusy(key);setError('');
  try{const r=await fetch('/api/admin/apple-business',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'The action could not be completed.');router.refresh();}
  catch(e){setError(e instanceof Error?e.message:'The action could not be completed.');}
  finally{setBusy('');}
 }
 const errors4xx=Number(data.requests?.errors_4xx_hour||0);
 const setup=!data.configured?'Not set up':!data.tablesReady?'Database tables missing':data.state?.last_error?'Error':data.state?.last_token_ok_at?'Connected':'Waiting for first run';
 return <section className="mt-8" aria-labelledby="apple-business-heading">
  <h2 id="apple-business-heading" className="text-lg font-semibold">Apple Business (Apple Maps)</h2>
  <p className="text-sm text-muted">Clients share their Apple locations with Tap Rater in Apple Business. Linked locations get the Google hours, phone and website. Checked every 15 minutes.</p>
  {!data.configured&&<AdminAlert className="mt-3">Apple keys are not set. After Apple approves Tap Rater, add APPLE_BUSINESS_API_URL, APPLE_BUSINESS_PARTNER_ORG_ID, APPLE_BUSINESS_CLIENT_ID and APPLE_BUSINESS_CLIENT_SECRET (see docs/apple-business.md).</AdminAlert>}
  {data.configured&&!data.tablesReady&&<AdminAlert tone="warning" className="mt-3">Run supabase/2026-12-10-apple-business.sql in Neon before the first sync.</AdminAlert>}
  {error&&<AdminAlert tone="danger" className="mt-3">{error}</AdminAlert>}
  <div className="my-4 grid gap-3 md:grid-cols-4">
   <AdminSummaryCard label="Connection" value={setup} description={data.environment?`${data.environment} · updates ${data.writesEnabled?'on':'off'}`:undefined}/>
   <AdminSummaryCard label="Last sign-in to Apple" value={date(data.state?.last_token_ok_at)} description={data.state?.last_error?`Last error: ${data.state.last_error}`:`Last run: ${date(data.state?.last_run_at)}`}/>
   <AdminSummaryCard label="4xx errors, last hour" value={String(errors4xx)} description={errors4xx>=1?'Apple asks for fewer than 1 an hour':'Within Apple’s limit'}/>
   <AdminSummaryCard label="Clients sharing" value={String(data.orgs.filter(o=>o.state==='ACTIVE').length)} description={`${data.locations.filter(l=>l.business_id).length} linked of ${data.locations.length} locations`}/>
  </div>
  {data.requests?.last_failure&&<p className="mb-3 text-xs text-muted">Last failed call: {date(data.requests.last_failure.at)} · {data.requests.last_failure.status} {data.requests.last_failure.path} · {data.requests.last_failure.error}</p>}
  {data.tablesReady&&<AdminDataTable caption="Apple locations shared with Tap Rater" headers={['Apple location','Client','Tap Rater location','Status','Last read / sent','Actions']} minWidth="900px">
   {!data.locations.length&&<tr><td className="p-3 text-muted" colSpan={6}>No client has shared an Apple location yet.</td></tr>}
   {data.locations.map(l=>{const key=l.apple_org_id+':'+l.apple_location_id,ids={appleOrgId:String(l.apple_org_id),appleLocationId:String(l.apple_location_id)},status=String(l.sync_status||'not_linked');
    const feedback=(l.feedback||{}) as {pending?:string[];hoursNote?:string|null};
    return <tr className="border-t align-top" key={key}>
     <td className="p-3"><strong>{l.apple_name||'Unnamed'}</strong><div className="text-xs text-muted">{l.apple_address}{l.apple_phone?` · ${l.apple_phone}`:''}</div>{l.place_card_url&&<a className="text-xs underline" href={String(l.place_card_url)} target="_blank" rel="noreferrer">Apple Maps place card</a>}</td>
     <td className="p-3">{l.legal_name}</td>
     <td className="p-3">{l.business_id?String(l.business_name):<AdminSelect aria-label={`Tap Rater location for ${l.apple_name}`} value={choice[key]||''} onChange={e=>setChoice({...choice,[key]:e.target.value})}><option value="">Choose location</option>{data.businesses.map(b=><option key={String(b.id)} value={String(b.id)}>{b.business_name}{b.phone?` · ${b.phone}`:''}</option>)}</AdminSelect>}</td>
     <td className="p-3"><AdminBadge tone={tone(status)}>{appleSyncLabels[status]||status}</AdminBadge>{l.state&&<div className="mt-1 text-xs text-muted">Apple: {l.state}</div>}
      {!!feedback.pending?.length&&<div className="mt-1 text-xs text-muted">Differs: {feedback.pending.join(', ')}</div>}
      {feedback.hoursNote&&<div className="mt-1 text-xs text-muted">Hours not sent: {feedback.hoursNote}</div>}
      {l.last_error&&<div className="mt-1 text-xs text-red-700">{l.last_error}</div>}</td>
     <td className="p-3 text-xs">{date(l.last_read_at)}<br/>{date(l.last_pushed_at)}</td>
     <td className="p-3 text-right"><div className="flex flex-wrap justify-end gap-2">
      {!l.business_id&&<AdminButton disabled={!choice[key]||busy===key} loading={busy===key} onClick={()=>act({action:'link',...ids,businessId:choice[key]})}>Link</AdminButton>}
      {l.business_id&&<AdminButton disabled={busy===key} onClick={()=>act({action:l.sync_enabled?'syncOff':'syncOn',...ids})}>{l.sync_enabled?'Stop sync':'Start sync'}</AdminButton>}
      {l.business_id&&<AdminButton variant="ghost" disabled={busy===key} onClick={()=>act({action:'unlink',...ids})}>Unlink</AdminButton>}
     </div></td>
    </tr>;})}
  </AdminDataTable>}
 </section>;
}
