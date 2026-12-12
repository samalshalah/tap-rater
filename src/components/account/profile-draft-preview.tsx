"use client";
import {useMemo} from 'react';
import {profileDraftChanges} from '@/lib/google-business/profile-suggestions';
import type {ProfileFields} from '@/lib/google-business/profile-data';
export function ProfileDraftPreview({observed,draft,busy,dirty,onSave,onEditor,changes:providedChanges}:{changes?:ReturnType<typeof profileDraftChanges>;observed:ProfileFields;draft:ProfileFields;busy:boolean;dirty:boolean;onSave:()=>void;onEditor:()=>void}){
 const changes=useMemo(()=>providedChanges??profileDraftChanges(observed,draft),[providedChanges,observed,draft]);
 return <section className="tr-profile-draft-preview" aria-label="Changes not on Google yet"><header><h3>Changes not on Google yet</h3><span>{changes.length} change{changes.length===1?'':'s'}{changes.length?(dirty?' · not saved yet':' · saved, not published'):''}</span></header>{changes.length?changes.map(change=><article key={change.key}><h4>{change.label}</h4><div className="tr-profile-compare"><section><h4>On Google now</h4><p>{change.before||'Nothing yet'}</p></section><section><h4>Your change</h4><p>{change.after||'Removed'}</p></section></div></article>):<p>Nothing waiting to publish. Make changes in Details, or use one of the Suggestions.</p>}<footer><small>Publish from Details when you’re ready. A few details can’t be sent to Google; Details marks which ones.</small><button className="tr-button-ghost" disabled={busy} onClick={onEditor}>Go to Details</button>{dirty&&<button className="tr-button-primary" disabled={busy} onClick={onSave}>Save for later</button>}</footer></section>;
}
