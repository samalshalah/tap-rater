'use client';
import {useEffect,useState} from 'react';
import {Sparkles,X} from 'lucide-react';
import {ModalDialog} from '@/components/ui/modal-dialog';
import {useReviewEndpoint} from './review-endpoint';
import type {Workspace} from './google-live-review-types';

type Choices={ai:boolean;positive:boolean;low:boolean};
/** Settings saved by the last step. 1–3★ are only ever drafts; draft-only plans never post automatically. */
export function activationSettings(w:Pick<Workspace,'business_id'|'auto_style'|'settings_version'|'reply_delay_minutes'|'reviews_draft_only'>,c:Choices){
 const automatic=c.ai&&c.positive&&!w.reviews_draft_only;
 return {businessId:w.business_id,aiConsent:c.ai,autoEnabled:automatic,four:automatic,five:automatic,lowStars:c.ai&&c.low,style:w.auto_style||'friendly',version:w.settings_version,confirmAutomaticPosting:automatic,delayMinutes:Number(w.reply_delay_minutes??5)};
}

/**
 * Last step after a new location connects to Google: AI replies, automatic 4–5★ replies and 1–3★ drafts are
 * pre-selected and explained, and one click turns them on. Nothing is turned on until the owner presses the button.
 */
export function ActivateRepliesStep({businessId,name,onDone}:{businessId:string;name:string;onDone:(turnedOn:boolean)=>void}){
 const endpoint=useReviewEndpoint();
 const [workspace,setWorkspace]=useState<Workspace|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [ai,setAi]=useState(true),[positive,setPositive]=useState(true),[low,setLow]=useState(false);
 useEffect(()=>{let active=true;fetch(endpoint,{cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||'Could not load reply settings.');const w=(d.workspaces as Workspace[]|undefined)?.find(item=>item.business_id===businessId);if(!w)throw Error('This location is still connecting. Try again in a moment.');if(active)setWorkspace(w);}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Could not load reply settings.');});return()=>{active=false;};},[endpoint,businessId]);
 const draftOnly=Boolean(workspace?.reviews_draft_only);
 const delay=Number(workspace?.reply_delay_minutes??5);
 async function turnOn(){
  if(!workspace)return;setBusy(true);setError('');
  try{
   const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'settings',settings:activationSettings(workspace,{ai,positive,low})})});
   const d=await r.json();if(!r.ok)throw Error(d.error||'Settings could not be saved.');
   onDone(ai);
  }catch(e){setError(e instanceof Error?e.message:'Settings could not be saved.');}finally{setBusy(false);}
 }
 const option=(checked:boolean,set:(v:boolean)=>void,title:string,detail:string,disabled=false)=><label className={`tr-activate-option${disabled?' is-disabled':''}`}><input type="checkbox" checked={checked} disabled={busy||disabled} onChange={e=>set(e.target.checked)}/><span><strong>{title}</strong><small>{detail}</small></span></label>;
 return <ModalDialog labelledBy="activate-replies-title" onClose={()=>{if(!busy)onDone(false);}}><div className="tr-card w-[min(560px,calc(100vw-32px))] max-h-[90dvh] space-y-4 overflow-auto p-5">
  <header className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-muted">Last step</p><h2 id="activate-replies-title" data-dialog-heading tabIndex={-1} className="flex items-center gap-2 text-xl font-bold"><Sparkles size={18} className="text-brand" aria-hidden="true"/>Turn on review replies</h2><p className="mt-1 text-sm text-muted">{name} is connected to Google.</p></div><button type="button" className="tr-button-ghost" aria-label="Close" disabled={busy} onClick={()=>onDone(false)}><X size={16}/></button></header>
  <p className="text-sm">AI replies and automatic 4★–5★ replies are on by default. Change anything you like, then press <strong>Turn on</strong>. You can change them anytime in Locations → Settings.</p>
  <div className="tr-activate-options">
   {option(ai,setAi,'AI writes replies to your reviews','Each new Google review gets a reply written in a friendly, professional tone.')}
   {option(ai&&positive&&!draftOnly,setPositive,'Post replies to 4★ and 5★ reviews automatically',draftOnly?'Your plan keeps every reply as a draft, so nothing is posted automatically.':`Posted to Google about ${delay} minutes after a new review arrives. No action needed from you.`,!ai||draftOnly)}
   {option(ai&&low,setLow,'Draft replies to 1★–3★ reviews for you to approve (optional)','Off unless you want it. Unhappy reviews are never posted automatically; if you turn this on, you review, edit and approve each draft.',!ai)}
  </div>
  <p className="text-xs text-muted">Your older reviews without a reply are answered too, newest first, a few each hour so Google sees a natural pace.</p>
  {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
  <footer className="flex flex-wrap justify-end gap-2"><button type="button" className="tr-button-ghost" disabled={busy} onClick={()=>onDone(false)}>Not now</button><button type="button" className="tr-button-primary" disabled={busy||!workspace} onClick={turnOn}>{busy?'Turning on…':'Turn on'}</button></footer>
 </div></ModalDialog>;
}
