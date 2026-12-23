'use client';
import {useReviewEndpoint} from './review-endpoint';
import {AiKnowledgeSettings} from './ai-knowledge-settings';
import {useState,useRef} from 'react';
import {ModalDialog} from '@/components/ui/modal-dialog';
import type {ReplyStyle} from '@/lib/review-ai-options';
import {AiRow} from './ai-setting-row';
export type ReviewAutomation={reviews_draft_only?:boolean;id:string;connected:boolean;ai_consent?:boolean;auto_enabled?:boolean;auto_four?:boolean;auto_five?:boolean;auto_style?:string;profile_ai_enabled?:boolean;settings_version?:number;reply_delay_minutes?:number;draft_low_stars?:boolean};
export function Toggle({label,on,disabled,onChange}:{label:string;on:boolean;disabled?:boolean;onChange:()=>void}){return <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onChange} className="inline-flex items-center gap-2 text-sm disabled:opacity-50"><span className={'relative inline-block h-5 w-9 rounded-full transition-colors '+(on?'bg-purple-600':'bg-slate-300')}><span className={'absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all '+(on?'left-[18px]':'left-0.5')}/></span><span>{label}</span><span className="text-xs text-muted">{on?'On':'Off'}</span></button>;}
type AutomationWorkspace={business_id:string;business_name:string;ai_consent:boolean;auto_enabled:boolean;auto_four:boolean;auto_five:boolean;auto_style:ReplyStyle;settings_version:number;reply_delay_minutes:number;draft_low_stars:boolean};
type AutomationChange='ai'|'positive'|'low';
export function ReviewAutomationControls({location,onSaved,compact=false}:{location:ReviewAutomation;onSaved:()=>Promise<void>;compact?:boolean}){
 const endpoint=useReviewEndpoint();
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const [postingConsent,setPostingConsent]=useState<string|null>(null);
 const activeLocation=useRef(location.id);activeLocation.current=location.id;
 const positiveOn=Boolean(location.ai_consent&&location.auto_enabled&&(location.auto_four||location.auto_five));
 async function save(w:AutomationWorkspace,key:AutomationChange,enabled:boolean){
  const ai=key==='ai'?enabled:w.ai_consent;
  const automatic=ai&&(key==='positive'?enabled:w.auto_enabled);
  const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'settings',settings:{businessId:w.business_id,aiConsent:ai,autoEnabled:automatic,four:key==='positive'?enabled:w.auto_four,five:key==='positive'?enabled:w.auto_five,lowStars:key==='low'?enabled:w.draft_low_stars===true,style:w.auto_style||'friendly',version:w.settings_version,confirmAutomaticPosting:automatic,delayMinutes:w.reply_delay_minutes??5}})});
  const d=await r.json();if(!r.ok)throw Error(d.error||'Settings could not be saved.');
  await onSaved();
 }
 async function change(key:AutomationChange,enabled:boolean){
  const id=location.id;setBusy(true);setError('');
  try{
   // Read the saved delay and version, including changes made in Reply schedule.
   const r=await fetch(endpoint,{cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.error||'Could not load review settings.');
   const w=d.workspaces?.find((item:AutomationWorkspace)=>item.business_id===id) as AutomationWorkspace|undefined;
   if(!w)throw Error('This location is unavailable.');if(activeLocation.current!==id)return;
   if(enabled&&key!=='ai'&&!w.ai_consent)throw Error('Turn on AI replies for this location first.');
   await save(w,key,enabled);
  }catch(e){setError(e instanceof Error?e.message:'Settings could not be saved.');}finally{setBusy(false);}
 }
 return <div className="space-y-3"><div className="flex flex-wrap items-center gap-5">
 <Toggle label="AI replies" on={Boolean(location.ai_consent)} disabled={busy||!location.connected} onChange={()=>change('ai',!location.ai_consent)}/>
 {!location.reviews_draft_only&&<Toggle label="4–5-star autopilot" on={positiveOn} disabled={busy||!location.connected||!location.ai_consent} onChange={()=>positiveOn?change('positive',false):setPostingConsent(location.id)}/>}
 <Toggle label="1–3-star drafts" on={Boolean(location.ai_consent&&location.draft_low_stars===true)} disabled={busy||!location.connected||!location.ai_consent} onChange={()=>change('low',location.draft_low_stars===false)}/>
 <AiKnowledgeSettings businessId={location.id} onSaved={onSaved}/>
 </div>{positiveOn&&location.auto_four!==location.auto_five&&<p className="text-xs text-muted">Currently {location.auto_five?'5':'4'}-star autopilot only.</p>}
 {!compact&&<p className="text-xs text-muted">{location.reviews_draft_only?'Imports and drafts only. Posting to Google and autopilot are disabled. Copy saved drafts to Google Business Profile if you want to publish them yourself.':<>AI replies use review text and ratings to prepare drafts within your monthly allowance. Automatic posting requires a separate opt-in. 1–3-star replies always need your manual submission.</>}</p>}
 {postingConsent===location.id&&<ModalDialog labelledBy="autopilot-consent-title" onClose={()=>setPostingConsent(null)}><section className="tr-listing-dialog space-y-4"><h2 id="autopilot-consent-title" tabIndex={-1} data-dialog-heading>Turn on automatic Google replies?</h2><p>Tap Rater will generate and publicly post replies to new and older unanswered 4–5-star reviews for this location, using your reply schedule and remaining AI allowance.</p><p>Existing replies, saved drafts and flagged spam are excluded. Replies to 1–3-star reviews stay as drafts. You can turn autopilot off in Reply settings.</p><div className="flex flex-wrap gap-3"><button type="button" className="tr-button-primary" disabled={busy} onClick={async()=>{if(activeLocation.current!==postingConsent)return;await change('positive',true);setPostingConsent(null);}}>Enable automatic posting</button><button type="button" className="tr-button-ghost" disabled={busy} onClick={()=>setPostingConsent(null)}>Keep autopilot off</button></div></section></ModalDialog>}
 {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
 </div>;
}

/** AI settings > Review replies, in plain words. The switches stay in Reviews, where posting needs its own consent. */
export function replySentence(l:ReviewAutomation){
 if(!l.ai_consent)return 'AI replies are off. Turn them on in Reviews.';
 const stars=l.auto_four&&l.auto_five?'4–5':l.auto_five?'5':'4';
 const auto=!l.reviews_draft_only&&l.auto_enabled&&(l.auto_four||l.auto_five);
 const low=l.draft_low_stars?' Reviews with 1–3 stars get a draft for you to check.':' Reviews with 1–3 stars are left for you to answer.';
 return (auto?`Replies to ${stars}-star reviews are written and posted automatically.`:l.reviews_draft_only?'The AI drafts replies. You copy them to Google yourself.':'Nothing is posted automatically. You can ask the AI for a draft on any review.')+low;
}
export function ProfileAgentControls({location,onSaved,onReview}:{location:ReviewAutomation;onSaved:()=>Promise<void>;onReview:()=>void}){
 const endpoint=useReviewEndpoint();
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function change(){setBusy(true);setError('');try{const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'profileAgent',settings:{businessId:location.id,enabled:!location.profile_ai_enabled,version:location.settings_version}})});const d=await r.json();if(!r.ok)throw Error(d.error||'Could not save settings.');await onSaved();}catch(e){setError(e instanceof Error?e.message:'Could not save settings.');}finally{setBusy(false);}}
 return <><AiRow title={<Toggle label="Profile suggestions" on={Boolean(location.profile_ai_enabled)} disabled={busy||!location.connected} onChange={change}/>} sentence={location.profile_ai_enabled?'Checks your Google profile and drafts fixes for you to check in Business info > Suggestions. Nothing changes on Google until you publish.':'Off. Turn it on and the AI checks your Google profile and drafts fixes for you.'} note={error&&<p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}><button className="tr-button-ghost min-h-9 px-3 text-xs" onClick={onReview}>See suggestions</button></AiRow>
 <AiRow title="Review replies" sentence={replySentence(location)}><a className="tr-button-ghost min-h-9 px-3 text-xs" href={`/account/reviews?location=${encodeURIComponent(location.id)}`}>Reply settings</a></AiRow></>;
}
