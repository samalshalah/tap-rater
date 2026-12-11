'use client';
import {WorkspaceToolbar,WorkspaceLoading} from './workspace-ui';
import {useEffect,useMemo,useState,type ReactNode} from 'react';
import dynamic from 'next/dynamic';
import {MountWhenActive} from '@/components/ui/mount-when-active';
import {useRouter,useSearchParams} from 'next/navigation';
import {ListingChannels} from './listing-channels';
const BusinessProfileEditor=dynamic(()=>import('./business-profile-editor').then(m=>m.BusinessProfileEditor),{loading:()=> <WorkspaceLoading label="Loading profile editor"/>});
import {mergeBusinessDraft} from '@/lib/google-business/business-details';
import {ProfileImprovements} from './profile-improvements';
import {GoogleUpdateNotice,type GoogleUpdate} from './google-update-notice';
import {ProfileDraftPreview} from './profile-draft-preview';
import {NeedsYou} from './needs-you';
const LocalIssueCenter=dynamic(()=>import('./local-issue-center').then(m=>m.LocalIssueCenter),{loading:()=> <WorkspaceLoading label="Loading profile findings"/>});
import {profileDraftChanges} from '@/lib/google-business/profile-suggestions';
import type {ProfileFields} from '@/lib/google-business/profile-data';
type Profile={observed:ProfileFields;draft:ProfileFields|null;version:number;synced_at:string;publish_state?:string;submitted_at?:string};
import {GoogleProfilePerformance,type Performance} from './google-profile-performance';
const PostBriefPanel=dynamic(()=>import('./post-brief').then(m=>m.PostBriefPanel),{loading:()=> <WorkspaceLoading label="Loading post brief"/>});
const GoogleProfilePosts=dynamic(()=>import('./google-profile-posts').then(m=>m.GoogleProfilePosts),{loading:()=> <WorkspaceLoading label="Loading posts"/>});
const GoogleProfilePhotos=dynamic(()=>import('./google-profile-photos').then(m=>m.GoogleProfilePhotos),{loading:()=> <WorkspaceLoading label="Loading photos"/>});
export function GoogleProfileManager({businessId,admin=false,view,businessInformation=false,profileControls}:{businessId:string;admin?:boolean;view:'profile'|'performance';businessInformation?:boolean;profileControls?:ReactNode}){
 const [profile,setProfile]=useState<Profile|null>(null),[draft,setDraft]=useState<ProfileFields|null>(null),[performance,setPerformance]=useState<Performance|null>(null),[days,setDays]=useState(28),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false),[pane,setPane]=useState<'improvements'|'preview'|'editor'|'posts'|'brief'|'photos'>(businessInformation?'editor':'improvements');
 const [findingsOpen,setFindingsOpen]=useState(false);
 const [postsKey,setPostsKey]=useState(0);
 function openFromNeeds(target:'posts'|'preview'|'improvements'){setPane(target);if(target==='improvements')window.setTimeout(()=>{const findings=document.getElementById('profile-ai-findings') as HTMLDetailsElement|null;if(findings){findings.open=true;window.setTimeout(()=>findings.scrollIntoView({behavior:'smooth',block:'start'}),250);}},0);}
 const [googleUpdate,setGoogleUpdate]=useState<GoogleUpdate|null>(null);
 const [photoOptions,setPhotoOptions]=useState<{url:string;label:string}[]>([]);
 type Section='About'|'Contact'|'Hours'|'More';
 const router=useRouter(),askedSection=useSearchParams().get('section');
 const [editorRequest,setEditorRequest]=useState<{section:Section}|undefined>(()=>businessInformation&&['About','Contact','Hours','More'].includes(askedSection||'')?{section:askedSection as Section}:undefined);
 // Clients edit business details in one place, Business Info; Google Profile sends them there.
 const linkEditor=!admin&&!businessInformation;
 function openEditor(section?:Section){
  if(!linkEditor){if(section)setEditorRequest({section});setPane('editor');return;}
  if(dirty){setError('Save your draft before leaving this page.');return;}
  router.push(`/account/business?location=${encodeURIComponent(businessId)}${section?'&section='+section:''}`);
 }
 const changes=useMemo(()=>profile&&draft?profileDraftChanges(profile.observed,draft):[],[profile?.observed,draft]);
 const endpoint=admin?'/api/admin/local/google':'/api/account/local/google';
 async function request(body?:unknown){const r=await fetch(body?endpoint:`${endpoint}?businessId=${businessId}&view=${view}&days=${days}`,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok)throw new Error(d.error);return d;}
 useEffect(()=>{let active=true;setBusy(true);setError('');setPerformance(null);setProfile(null);setDraft(null);setDirty(false);setNotice('');setFindingsOpen(false);setPane(businessInformation?'editor':'improvements');request().then(d=>{if(!active)return;if(view==='performance')setPerformance(d);else{setProfile(d.profile);setGoogleUpdate(d.googleUpdate||null);setDraft(d.profile?mergeBusinessDraft(d.profile.observed,d.profile.draft):null);}}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setBusy(false);});return()=>{active=false;};},[businessId,view,days,endpoint]);
 async function act(action:'refresh'|'save'|'publish'|'checkPublish',draftToSave?:typeof draft){setBusy(true);setError('');setNotice('');try{const result=await request({action,businessId,...(action==='save'||action==='publish'?{draft:draftToSave??draft,version:profile?.version}:{}),...(action==='publish'?{confirmPublish:true}:{})});const d=await request();setProfile(d.profile);setGoogleUpdate(d.googleUpdate||null);setDraft(d.profile?mergeBusinessDraft(d.profile.observed,d.profile.draft):null);setDirty(false);setNotice(action==='publish'||action==='checkPublish'?`Changes submitted to Google. Google may review them before they appear.${result.remaining?.length?' Other changes remain saved as drafts.':''}`:action==='save'?(draftToSave?(linkEditor?'Saved to your draft. Nothing is on Google yet. Publish it from Business Info when you’re ready.':'Saved to your draft. Nothing is on Google yet. Press Publish to Google when you’re ready.'):'Draft saved.'):'Google profile refreshed. Saved drafts were preserved.');}catch(e){setError(e instanceof Error?e.message:'Unable to load Google data.');if(action==='publish'||action==='checkPublish'){try{const d=await request();setProfile(d.profile);}catch{/* Preserve edits when the status cannot be reloaded. */}}}finally{setBusy(false);}}
 return <div className="tr-marketing-feature tr-profile-feature space-y-3"><WorkspaceToolbar label={view==='profile'?'Profile tools':'Report tools'}>{profileControls}<span className="tr-toolbar-caption">{view==='profile'?(dirty?'Unsaved changes':profile?.draft?'Saved draft':profileControls?'':'Google Business Profile'):'Google performance'}</span>{view==='profile'?<button disabled={busy||dirty} onClick={()=>act('refresh')} className="tr-button-ghost">Refresh from Google</button>:<label className="text-sm">Reporting period<select className="ml-2 rounded-lg border border-line p-2" value={days} onChange={e=>setDays(Number(e.target.value))}><option value={7}>7 days</option><option value={28}>28 days</option><option value={90}>90 days</option><option value={180}>6 months</option><option value={365}>12 months</option></select></label>}</WorkspaceToolbar>
 {error&&<p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{error} {view==='performance'?'Performance data is unavailable. Check your Google connection and try again.':''}</p>}
 {notice&&<p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
 {busy&&!profile&&!performance&&<WorkspaceLoading label="Loading Google data"/>}{busy&&(profile||performance)&&<p role="status" className="text-sm text-muted">Updating…</p>}
 {view==='profile'&&!busy&&!profile&&!error&&<div className="rounded-xl border border-dashed border-line p-10 text-center"><h3 className="font-semibold">Import this location’s Google profile</h3><p className="mt-2 text-sm text-muted">Refresh from Google to start a draft from the current business details.</p><button className="tr-button-primary mt-4" onClick={()=>act('refresh')}>Import Google profile</button></div>}
 {view==='profile'&&googleUpdate&&!admin&&<GoogleUpdateNotice update={googleUpdate} businessId={businessId} endpoint={endpoint} onDone={message=>{setGoogleUpdate(null);setNotice(message);}}/>}
 {view==='profile'&&profile&&draft&&<>
 {!businessInformation&&!admin&&<NeedsYou businessId={businessId} profileChanges={changes.length} refreshKey={`${pane}:${profile.version}`} postsEndpoint={endpoint} onOpen={openFromNeeds} onPostsChanged={()=>setPostsKey(k=>k+1)}/>}
 {!businessInformation&&<nav className="tr-profile-view-tabs" aria-label="Google profile views"><button className="tr-button-ghost" id="profile-improvements" aria-pressed={pane==='improvements'} onClick={()=>setPane('improvements')}>Improvements</button><button className="tr-button-ghost" aria-pressed={pane==='preview'} onClick={()=>setPane('preview')}>Preview draft ({changes.length})</button><button className="tr-button-ghost" aria-pressed={pane==='editor'} onClick={()=>openEditor()}>{linkEditor?'Edit business info':'Business profile'}{dirty?' · Unsaved':profile.draft?' · Saved draft':''}</button><button className="tr-button-ghost" aria-pressed={pane==='posts'} onClick={()=>setPane('posts')}>Posts</button>{!admin&&<button className="tr-button-ghost" aria-pressed={pane==='brief'} onClick={()=>setPane('brief')}>Post brief</button>}<button className="tr-button-ghost" aria-pressed={pane==='photos'} onClick={()=>setPane('photos')}>Photos</button></nav>}
 <div hidden={pane!=='improvements'} className="space-y-3"><ProfileImprovements key={`${businessId}:${profile.version}`} observed={profile.observed} draft={draft} syncedAt={profile.synced_at} busy={busy||['publishing','uncertain'].includes(profile.publish_state||'')} onDescription={description=>{const next={...draft,description};setDraft(next);void act('save',next);}} onEditor={section=>openEditor(section)}/>
 <details id="profile-ai-findings" className="tr-profile-ai-findings" onToggle={event=>setFindingsOpen(event.currentTarget.open)}><summary>AI drafts & existing notifications</summary>
 <MountWhenActive key={businessId} active={findingsOpen&&pane==='improvements'}><LocalIssueCenter key={`${businessId}:${profile.version}`} businessId={businessId} admin={admin} profileOnly onUseDescription={text=>{if(dirty){setError('Save your current draft before copying an AI suggestion.');return;}setDraft({...draft,description:text});setDirty(true);setPane('preview');setNotice('AI description copied into your unsaved draft. Review it alongside your existing draft, then save if you want to keep it. Nothing was published.');}}/></MountWhenActive></details></div>
 {!businessInformation&&<div hidden={pane!=='posts'}><MountWhenActive key={businessId+':posts:'+postsKey} active={pane==='posts'}><GoogleProfilePosts businessId={businessId} endpoint={endpoint} photos={photoOptions} agentEndpoint={admin?undefined:'/api/account/post-agent'}/></MountWhenActive></div>}
 {!businessInformation&&!admin&&<div hidden={pane!=='brief'}><MountWhenActive key={businessId+':brief'} active={pane==='brief'}><PostBriefPanel businessId={businessId}/></MountWhenActive></div>}
 {!businessInformation&&<div hidden={pane!=='photos'}><MountWhenActive key={businessId+':photos'} active={pane==='photos'}><GoogleProfilePhotos businessId={businessId} onPhotos={photos=>setPhotoOptions(photos.map((p,i)=>({url:p.public_url,label:p.label||`Photo ${photos.length-i} · ${new Date(p.created_at).toLocaleDateString()}`})))}/></MountWhenActive></div>}
 <div hidden={pane!=='preview'}><ProfileDraftPreview changes={changes} observed={profile.observed} draft={draft} busy={busy||['publishing','uncertain'].includes(profile.publish_state||'')} dirty={dirty} onSave={()=>act('save')} onEditor={()=>openEditor()}/></div>
 <div hidden={pane!=='editor'}>
<MountWhenActive key={businessId} active={pane==='editor'}><BusinessProfileEditor requestedSection={editorRequest} businessId={businessId} draft={draft} observed={profile.observed} busy={busy} dirty={dirty} syncedAt={profile.synced_at} onChange={value=>{setDraft(value);setDirty(true);setNotice('');}} onSave={()=>act('save')} onPublish={()=>act('publish')} onCheckPublish={()=>act('checkPublish')} publishState={profile.publish_state}/></MountWhenActive>
 {businessInformation&&<ListingChannels publishState={profile.publish_state} submittedAt={profile.submitted_at} syncedAt={profile.synced_at} dirty={dirty} hasDraft={changes.length>0}/>}</div></>}
 {view==='performance'&&performance&&<GoogleProfilePerformance performance={performance} days={days}/>}
 </div>;
}
