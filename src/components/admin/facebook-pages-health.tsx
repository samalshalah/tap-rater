'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {AdminAlert,AdminBadge,AdminButton,AdminDataTable,AdminSummaryCard} from './admin-ui';
import {facebookSyncLabels} from '@/lib/facebook-pages/labels';
import type {FacebookPagesHealth} from '@/lib/facebook-pages/admin';

const date=(v:unknown)=>v?new Date(String(v)).toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'Never';
const tone=(status:string)=>/reconnect|error|changed_on_facebook/.test(status)?'warning':status==='in_sync'?'success':'neutral';

/** Facebook Pages: setup, Graph API health and the Pages clients connected in Listings. */
export function FacebookPagesHealthPanel({data}:{data:FacebookPagesHealth}){
 const router=useRouter(),[busy,setBusy]=useState(''),[error,setError]=useState('');
 async function act(businessId:string,action:'syncOn'|'syncOff'){
  setBusy(businessId);setError('');
  try{const r=await fetch('/api/admin/facebook-pages',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,businessId})});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'The action could not be completed.');router.refresh();}
  catch(e){setError(e instanceof Error?e.message:'The action could not be completed.');}
  finally{setBusy('');}
 }
 const setup=!data.configured?'Not set up':!data.tablesReady?'Database tables missing':data.state?.last_error?'Error':data.state?.last_run_at?'Running':'Waiting for first run';
 const needsReconnect=data.pages.filter(p=>p.sync_status==='reconnect').length;
 return <section className="mt-8" aria-labelledby="facebook-pages-heading">
  <h2 id="facebook-pages-heading" className="text-lg font-semibold">Facebook Pages</h2>
  <p className="text-sm text-muted">Clients connect their Facebook Page in Listings. Connected Pages get the Google hours, phone and website. Checked every 15 minutes.</p>
  {!data.configured&&<AdminAlert className="mt-3">Facebook app settings are not set. Add FACEBOOK_APP_ID, FACEBOOK_LOGIN_CONFIG_ID and FACEBOOK_APP_SECRET (see docs/facebook-pages.md).</AdminAlert>}
  {data.configured&&!data.tablesReady&&<AdminAlert tone="warning" className="mt-3">Run supabase/2026-12-10-facebook-pages.sql in Neon before the first connection.</AdminAlert>}
  {error&&<AdminAlert tone="danger" className="mt-3">{error}</AdminAlert>}
  <div className="my-4 grid gap-3 md:grid-cols-4">
   <AdminSummaryCard label="Connection" value={setup} description={data.configured?`App ${data.appId} · updates ${data.writesEnabled?'on':'off'}`:undefined}/>
   <AdminSummaryCard label="Last run" value={date(data.state?.last_run_at)} description={data.state?.last_error?`Last error: ${data.state.last_error}`:undefined}/>
   <AdminSummaryCard label="Errors, last 24 hours" value={String(Number(data.requests?.errors_day||0))} description={`${Number(data.requests?.calls_day||0)} calls`}/>
   <AdminSummaryCard label="Pages connected" value={String(data.pages.length)} description={needsReconnect?`${needsReconnect} need the client to reconnect`:undefined}/>
  </div>
  {data.requests?.last_failure&&<p className="mb-3 text-xs text-muted">Last failed call: {date(data.requests.last_failure.at)} · {data.requests.last_failure.status} {data.requests.last_failure.path} · {data.requests.last_failure.error}</p>}
  {data.tablesReady&&<AdminDataTable caption="Facebook Pages connected by clients" headers={['Facebook Page','Tap Rater location','Status','Last read / sent','Actions']} minWidth="800px">
   {!data.pages.length&&<tr><td className="p-3 text-muted" colSpan={5}>No client has connected a Facebook Page yet.</td></tr>}
   {data.pages.map(p=>{const id=String(p.business_id),status=String(p.sync_status||'connected');const detail=(p.detail||{}) as {pending?:string[];sent?:string[];hoursNote?:string|null};
    return <tr className="border-t align-top" key={id}>
     <td className="p-3"><strong>{p.page_name||'Unnamed Page'}</strong>{p.page_link&&<div><a className="text-xs underline" href={String(p.page_link)} target="_blank" rel="noreferrer">Open on Facebook</a></div>}</td>
     <td className="p-3">{p.business_name}</td>
     <td className="p-3"><AdminBadge tone={tone(status)}>{p.sync_enabled?facebookSyncLabels[status]||status:'Sync paused'}</AdminBadge>
      {!!detail.pending?.length&&<div className="mt-1 text-xs text-muted">Differs: {detail.pending.join(', ')}</div>}
      {!!detail.sent?.length&&<div className="mt-1 text-xs text-muted">Last sent: {detail.sent.join(', ')}</div>}
      {detail.hoursNote&&<div className="mt-1 text-xs text-muted">Hours not sent: {detail.hoursNote}</div>}
      {p.last_error&&<div className="mt-1 text-xs text-red-700">{p.last_error}</div>}</td>
     <td className="p-3 text-xs">{date(p.last_read_at)}<br/>{date(p.last_pushed_at)}</td>
     <td className="p-3 text-right"><AdminButton disabled={busy===id} onClick={()=>act(id,p.sync_enabled?'syncOff':'syncOn')}>{p.sync_enabled?'Pause sync':'Resume sync'}</AdminButton></td>
    </tr>;})}
  </AdminDataTable>}
 </section>;
}
