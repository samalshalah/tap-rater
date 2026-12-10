"use client";
import {useCallback,useEffect,useState} from 'react';
import {facebookSyncLabels} from '@/lib/facebook-pages/labels';

type Status={configured:boolean;page:{page_name:string;page_link:string;sync_enabled:boolean;sync_status:string;last_error:string|null;detail:{hoursNote?:string|null}|null}|null;choices:{id:string;name:string;can_manage:boolean}[]};
const returnNotes:Record<string,string>={cancelled:'Facebook connection cancelled.',failed:'Facebook didn’t finish connecting. Try again.',no_pages:'No Facebook Pages were shared. Connect again and choose your Page.'};

/** Listings → Facebook: connect the location's Facebook Page so its phone, website and hours follow Google. */
export function FacebookConnect({businessId}:{businessId:string}){
 const [status,setStatus]=useState<Status|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [note]=useState(()=>typeof window==='undefined'?'':returnNotes[new URL(window.location.href).searchParams.get('facebook')||'']||'');
 const load=useCallback(async()=>{
  const response=await fetch(`/api/account/facebook?businessId=${businessId}`,{cache:'no-store'});
  const body=await response.json().catch(()=>({}));
  if(response.ok)setStatus(body as Status);else setError(String(body.error||'Facebook status is unavailable.'));
 },[businessId]);
 useEffect(()=>{void load();},[load]);
 // Show the return note once; a reload shouldn't repeat it or reopen this window.
 useEffect(()=>{const url=new URL(window.location.href);if(url.searchParams.has('facebook')){url.searchParams.delete('facebook');window.history.replaceState(null,'',url);}},[]);
 async function post(payload:Record<string,unknown>){
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/account/facebook',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({businessId,...payload})});
   const body=await response.json().catch(()=>({}));
   if(!response.ok){setError(String(body.error||'Try again.'));return;}
   if(body.authorizationUrl){window.location.href=String(body.authorizationUrl);return;}
   await load();
  }finally{setBusy(false);}
 }
 if(!status)return error?<p className="text-sm text-muted">{error}</p>:null;
 if(!status.configured&&!status.page)return <p className="text-sm text-muted">Connecting your Facebook Page from Tap Rater is coming soon.</p>;
 const page=status.page;
 return <div className="tr-facebook-connect">
  {note&&!page&&<p className="text-sm text-muted">{note}</p>}
  {page?<>
   <p className="text-sm"><strong>Connected:</strong> {page.page_link?<a href={page.page_link} target="_blank" rel="noopener noreferrer">{page.page_name||'Facebook Page'}</a>:page.page_name||'Facebook Page'} · {page.sync_enabled?facebookSyncLabels[page.sync_status]||page.sync_status:'Sync paused by Tap Rater'}</p>
   {page.detail?.hoursNote&&<p className="text-sm text-muted">Hours not sent: {page.detail.hoursNote}.</p>}
   {page.sync_status==='changed_on_facebook'&&<p className="text-sm text-muted">Someone edited the Page on Facebook. Tap Rater leaves that edit until your Google details change.</p>}
   {page.sync_status==='reconnect'?<button className="tr-button-primary" disabled={busy} onClick={()=>post({action:'connect'})}>Reconnect Facebook</button>
    :<button className="tr-button-ghost" disabled={busy} onClick={()=>{if(window.confirm('Disconnect this Facebook Page? Tap Rater stops updating it. The Page itself doesn’t change.'))void post({action:'disconnect',confirm:true});}}>Disconnect Facebook</button>}
  </>:status.choices.length?<>
   <p className="text-sm">Choose the Facebook Page for this location:</p>
   {status.choices.map(c=><p key={c.id}><button className="tr-button-ghost" disabled={busy||!c.can_manage} onClick={()=>post({action:'bind',pageId:c.id})}>{c.name}</button>{!c.can_manage&&<span className="text-sm text-muted"> Needs full control of the Page</span>}</p>)}
  </>:<>
   <p className="text-sm text-muted">Connect your Page and Tap Rater keeps its phone, website and hours the same as Google.</p>
   <button className="tr-button-primary" disabled={busy} onClick={()=>post({action:'connect'})}>Connect Facebook</button>
  </>}
  {error&&<p className="text-sm" role="alert">{error}</p>}
 </div>;
}
