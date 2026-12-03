'use client';
import {useState} from 'react';
import type {ProfileChange} from '@/lib/google-business/profile-change-watch';

export type GoogleUpdate={changes:ProfileChange[];detectedAt:string;fingerprint:string};

/** Shown when Google changed the owner's profile on Maps and Search without them. */
export function GoogleUpdateNotice({update,businessId,endpoint,onDone}:{update:GoogleUpdate;businessId:string;endpoint:string;onDone:(message:string)=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const restorable=update.changes.some(c=>c.restorable),addressOnly=update.changes.some(c=>!c.restorable);
 async function choose(choice:'restore'|'accept'){
  setBusy(true);setError('');
  try{
   const r=await fetch(endpoint,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'googleUpdate',businessId,choice,fingerprint:update.fingerprint})});
   const d=await r.json();if(!r.ok)throw new Error(d.error||'Google did not accept the change.');
   onDone(choice==='restore'?'Your details were sent back to Google. Google may take a few days to show them again.':'Kept Google’s version. It is now saved as your own.');
  }catch(e){setError(e instanceof Error?e.message:'Google did not accept the change.');}finally{setBusy(false);}
 }
 return <section className="tr-google-update" aria-labelledby="google-update-title">
  <h3 id="google-update-title">Google changed your profile</h3>
  <p className="text-sm text-muted">Google sometimes edits a profile from suggestions by the public. Noticed {new Date(update.detectedAt).toLocaleDateString()}. Check each change and choose what customers should see.</p>
  <table><thead><tr><th scope="col">Detail</th><th scope="col">Google now shows</th><th scope="col">Yours</th></tr></thead>
   <tbody>{update.changes.map(c=><tr key={c.field}><th scope="row">{c.label}</th><td>{c.google||<em>Removed</em>}</td><td>{c.ours||<em>Not set</em>}</td></tr>)}</tbody></table>
  {addressOnly&&<p className="text-xs text-muted">Address changes are made in Google Business Profile itself, because Google may ask you to verify the business again.</p>}
  {error&&<p role="alert" className="text-sm text-amber-900">{error}</p>}
  <div className="tr-google-update-actions">
   {restorable&&<button type="button" className="tr-button-primary" disabled={busy} onClick={()=>choose('restore')}>{busy?'Sending…':'Put mine back'}</button>}
   <button type="button" className="tr-button-ghost" disabled={busy} onClick={()=>choose('accept')}>Keep Google’s</button>
  </div>
 </section>;
}
