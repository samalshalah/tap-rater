"use client";
import {activateListRow} from './list-row-action';
import {useEffect,useMemo,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {useRouter,useSearchParams} from 'next/navigation';
import {Plus,Search,X,AlertCircle,AlertTriangle,CheckCircle2,Clock3,Pause} from 'lucide-react';
import {ModalDialog} from '@/components/ui/modal-dialog';
import {NotificationSettingsDialog,notificationsOn} from './review-notification-locations';
import {AiRepliesDialog,aiReplyState} from './ai-reply-locations';
import type {ReviewEmailSettings} from '@/lib/review-email-preferences';
import {WorkspacePageHeader} from './workspace-ui';
import {GoogleConnectionWizard} from './google-connection-wizard';
import {ActivateRepliesStep} from './activate-replies-step';
import {BusinessEditor} from './business-information';
import {SetupBusinessPicker} from './setup-business-picker';
import {LocationGroupDialog} from './location-group-dialog';
import type {LocationGroups} from '@/lib/location-groups';
import type {GoogleBusinessSelection} from '@/lib/google-places-client';
import type {AccountBusiness} from '@/lib/account-business-drafts';
import {draftHealth} from '@/lib/customer-location-health';
type Location={plan_managed?:boolean;plan_active?:boolean;service_pause_available?:boolean;service_paused?:boolean;settings_version:number;id:string;business_name:string;address:string;connected:boolean;google_assignment_exists:boolean;google_enabled:boolean;google_connection_available:boolean;synced_at:string|null;last_error:string|null;draft_error:string|null;draft_due_at:string|null;ai_consent?:boolean;reviews_draft_only?:boolean;auto_enabled:boolean;auto_four:boolean;auto_five:boolean;draft_low_stars:boolean;unanswered_count:number;positive_unanswered_count:number;review_count:number;draft_count:number;manual_draft_count:number;active_draft_count:number;historical_draft_count:number;local_profile_version:number;rating_summary:{sum:number;count:number}};
type Snapshot={locations:Location[];listings:{business_id:string;status:string}[];licenses?:{unlimited_locations:boolean;location_limit:number;used:number;period_locked?:boolean;reserved_until?:string|null}};

const locationStatuses = {
 ended: {label:'Service ended', icon:Clock3, className:''},
 serviceActive: {label:'Service active', icon:CheckCircle2, className:'is-success'},
 servicePaused: {label:'Service paused', icon:Pause, className:''},
 connect: {label:'Connect Google', icon:AlertCircle, className:'is-danger'},
 import: {label:'Review import failed', icon:AlertCircle, className:'is-danger'},
 draft: {label:'Automatic drafting will retry', icon:AlertTriangle, className:'is-warning'},
 updating: {label:'Updating reviews', icon:Clock3, className:'is-brand'},
 paused: {label:'Reply automation off', icon:AlertTriangle, className:''},
 connected: {label:'Connected', icon:CheckCircle2, className:'is-success'},
};
const statusOrder = Object.keys(locationStatuses);

function statusFor(location: Location): keyof typeof locationStatuses {
 if (location.plan_managed&&!location.plan_active) return 'ended';
 if (location.service_paused) return 'servicePaused';
 if (!location.connected) return 'connect';
 if (location.last_error) return 'import';
 if (location.draft_error) return 'draft';
 if (!location.synced_at || Date.now()-new Date(location.synced_at).getTime()>45*60*1000) return 'updating';
 if (location.service_pause_available) return 'serviceActive';
 return location.auto_enabled ? 'connected' : 'paused';
}

function needsAttention(location: Location) {
 const status = statusFor(location);
 return status === 'connect' || status === 'import' || draftHealth(location.draft_error)?.requiresAttention === true;
}

export const usStates=['AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

/**
 * A typed-in location: name required; a bare domain becomes https://. Returns null when the name is empty.
 * The address parts are saved as one line in Google’s format, e.g. "23 Main St Ste 4, Stafford, VA 22554, USA".
 */
export function manualFields(form:FormData){
 const value=(key:string)=>String(form.get(key)||'').trim().replace(/\s+/g,' ');
 const name=value('name');if(!name)return null;
 const site=value('website');
 const street=[value('street'),value('suite')].filter(Boolean).join(' ');
 const region=[value('state'),value('zip')].filter(Boolean).join(' ');
 const parts=[street,value('city'),region].filter(Boolean);
 return {name,address:parts.length?[...parts,'USA'].join(', '):'',phone:value('phone'),website:site&&!/^https?:\/\//i.test(site)?'https://'+site:site};
}

export function CustomerLocations({businesses,notifications={},email=''}:{businesses:AccountBusiness[];notifications?:Record<string,ReviewEmailSettings>;email?:string}){
 const router=useRouter(),params=useSearchParams();
 const [data,setData]=useState<Snapshot|null>(null),[items,setItems]=useState(businesses),[query,setQuery]=useState(''),[view,setView]=useState<'attention'|'tasks'|'all'>('all'),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [connecting,setConnecting]=useState<{id:string;name:string;address:string}|null>(null);
 const [selection,setSelection]=useState<GoogleBusinessSelection|null>(null);
 const [serviceTarget,setServiceTarget]=useState<Location|null>(null);
 const [editing,setEditing]=useState<AccountBusiness|null>(null),[adding,setAdding]=useState(false),[removing,setRemoving]=useState<Location|null>(null);
 const [notifying,setNotifying]=useState<string|null>(()=>params.get('notify'));
 const [aiTarget,setAiTarget]=useState<{id:string;name:string}|null>(()=>{const id=params.get('ai');return id?{id,name:''}:null;});
 const [settingsFor,setSettingsFor]=useState<Location|null>(null);
 const [activating,setActivating]=useState<{id:string;name:string}|null>(null);
 // Businesses that are not on Google Maps are typed in by hand (Listings, Facebook and Apple work without Google).
 const [manual,setManual]=useState(false);
 // Location groups (one practice with several offices) share Google posts.
 const [groups,setGroups]=useState<LocationGroups|null>(null),[grouping,setGrouping]=useState<Location|null>(null);
 async function loadGroups(){const r=await fetch('/api/account/location-groups',{cache:'no-store'});setGroups(r.ok?await r.json():null);}
 useEffect(()=>{loadGroups().catch(()=>setGroups(null));},[]);
 const groupOf=(id:string)=>groups?.groups.find(group=>group.locationIds.includes(id));
 function closeAi(){setAiTarget(null);if(typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('ai')){const next=new URLSearchParams(window.location.search);next.delete('ai');window.history.replaceState(null,'',window.location.pathname+(next.size?'?'+next.toString():''));}}
 function closeNotifications(){setNotifying(null);if(typeof window!=='undefined'&&params.get('notify')){const next=new URLSearchParams(window.location.search);next.delete('notify');window.history.replaceState(null,'',window.location.pathname+(next.size?'?'+next.toString():''));}router.refresh?.();}
 async function refresh(){const r=await fetch('/api/account/local',{cache:'no-store'});const value=await r.json();if(!r.ok)throw Error(value.error);setData(value);}
 useEffect(()=>{refresh().catch(e=>setError(e.message));},[]);
 useEffect(()=>{const id=params.get('connect');if(!id||!data)return;const l=data.locations.find(x=>x.id===id);if(!l)return;const info=items.find(b=>b.id===id)?.current;setConnecting({id,name:info?.name||l.business_name,address:info?.address||l.address||''});const next=new URLSearchParams(window.location.search);next.delete('connect');window.history.replaceState(null,'',window.location.pathname+(next.size?'?'+next.toString():''));},[data]);
 function closeConnecting(){setConnecting(null);const next=new URLSearchParams(window.location.search);['connection','step','reason'].forEach(k=>next.delete(k));window.history.replaceState(null,'',window.location.pathname+(next.size?'?'+next.toString():''));}
 async function mutate(value:object,refreshAfter=true){const r=await fetch('/api/account/local',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)});const result=await r.json();if(!r.ok)throw Error(result.error);if(refreshAfter){await refresh();router.refresh();}return result;}
 async function add(event:FormEvent<HTMLFormElement>){event.preventDefault();const typed=manual?manualFields(new FormData(event.currentTarget)):null;if(busy||(manual?!typed:!selection))return;setBusy(true);setError('');try{const fields=typed||{name:selection!.name,address:selection!.formattedAddress,phone:'',website:''};const result=await mutate({action:'createLocation',...fields},false);setItems(old=>[...old,{id:result.id,current:fields,draft:null,version:0}]);setAdding(false);setSelection(null);setManual(false);if(typed)setNotice('Location added. It isn’t connected to Google, so add its hours in Business Info. Listings, Facebook and Apple use the details saved here.');else{setNotice('');setConnecting({id:result.id,name:fields.name,address:fields.address});}router.refresh();refresh().catch(()=>setNotice('Location added. Refresh the list to see the latest details.'));}catch(e){setError(e instanceof Error?e.message:'Could not add location.');}finally{setBusy(false);}}
 async function remove(){if(!removing||busy)return;setBusy(true);setError('');try{await mutate({action:'deleteLocation',businessId:removing.id,version:removing.local_profile_version});setRemoving(null);setNotice('Location removed.');}catch(e){setError(e instanceof Error?e.message:'Could not remove location.');}finally{setBusy(false);}}
 async function toggleService(){if(!serviceTarget||busy)return;setBusy(true);setError('');try{const paused=!serviceTarget.service_paused;await mutate({action:'setServicePaused',businessId:serviceTarget.id,paused,version:serviceTarget.settings_version});setServiceTarget(null);setView('all');setNotice(paused?'Service paused. Imports and drafting have stopped. Billing and your licence are unchanged.':'Service resumed. Imports and drafting can continue with your saved settings.');}catch(e){setError(e instanceof Error?e.message:'Could not update service.');}finally{setBusy(false);}}
 const canAdd=Boolean(data?.licenses&&(data.licenses.unlimited_locations||data.licenses.used<data.licenses.location_limit));
 const selectedLocationId=params.get('location')||'';
 const matchingLocations=useMemo(()=>data?.locations.filter(l=>{if(selectedLocationId&&l.id!==selectedLocationId)return false;const info=items.find(b=>b.id===l.id);return [info?.draft?.name||l.business_name,info?.draft?.address||l.address].join(' ').toLowerCase().includes(query.toLowerCase());})||[],[data,items,query,selectedLocationId]);
 const summary=useMemo(()=>{
  const locations=data?.locations||[];
  const needsAction=locations.filter(needsAttention).length;
  const tasks=locations.reduce((total,l)=>total+(Number(l.active_draft_count)||0),0);
  const history=locations.reduce((total,l)=>total+(Number(l.historical_draft_count)||0),0);
  return {needsAction,tasks,history,connected:locations.filter(l=>l.connected).length};
 },[data]);
 const visible=useMemo(()=>matchingLocations.filter(l=>selectedLocationId||view==='all'||(view==='tasks'?Number(l.active_draft_count)>0:needsAttention(l))).sort((a,b)=>{
  const rank=(location:Location)=>statusOrder.indexOf(statusFor(location));
  const difference=rank(a)-rank(b);if(difference)return difference;
  return (Number(b.active_draft_count)||0)-(Number(a.active_draft_count)||0);
 }),[matchingLocations,selectedLocationId,view]);
 const modal=(title:string,content:React.ReactNode,onClose:()=>void)=><ModalDialog labelledBy="location-dialog-title" onClose={()=>{if(!busy)onClose();}}><div className="tr-card w-[min(520px,calc(100vw-32px))] max-h-[90dvh] overflow-auto p-5"><header className="mb-4 flex items-center justify-between"><strong id="location-dialog-title" data-dialog-heading tabIndex={-1}>{title}</strong><button aria-label="Close" disabled={busy} onClick={onClose}><X size={20}/></button></header>{error&&<p role="alert" className="mb-3 text-sm text-red-700">{error}</p>}{content}</div></ModalDialog>;
 const settingsLocation=settingsFor?data?.locations.find(l=>l.id===settingsFor.id)||settingsFor:null;
 const openFromSettings=(action:()=>void)=>{setSettingsFor(null);setError('');setNotice('');action();};
 const views:[typeof view,string,number][]=[['all','All locations',data?.locations.length||0],['tasks','Replies to review',summary.tasks],['attention','Need attention',summary.needsAction]];
 return <section className="tr-locations-page"><WorkspacePageHeader title="Locations" subtitle={data?`${summary.connected} connected to Google · ${summary.tasks.toLocaleString()} ${summary.tasks===1?'reply':'replies'} to review`:'Your locations and their Google reviews.'} actions={<button className="tr-button-ghost flex items-center gap-2" disabled={!data} onClick={()=>{setError('');setSelection(null);setAdding(true);}}><Plus size={16}/>Add location</button>}/>
 {!adding&&!removing&&!serviceTarget&&error&&<p role="alert" className="mb-3 text-red-700">{error} <button onClick={()=>refresh().catch(e=>setError(e.message))}>Retry</button></p>}{notice&&<p role="status" className="mb-3 text-sm text-purple-700">{notice}</p>}
 <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><label className="flex w-full max-w-sm items-center gap-2 rounded-md border border-line bg-white px-3"><Search size={16}/><input aria-label="Search locations" className="w-full bg-transparent text-sm outline-none" placeholder="Search locations" value={query} onChange={e=>setQuery(e.target.value)}/></label>{data&&!selectedLocationId&&<div className="tr-segmented flex text-sm" role="group" aria-label="Location view">{views.map(([key,label,count])=><button key={key} type="button" aria-pressed={view===key} className="rounded px-3 py-1.5" onClick={()=>setView(key)}>{label} · {count.toLocaleString()}</button>)}</div>}</div>
 {!data&&!error&&<p role="status">Loading locations...</p>}
  {visible.length>0&&<div className="tr-location-list" role="list" aria-label="Google review locations">
     {visible.map(location => {
      const business = items.find(item => item.id === location.id);
      const info = business?.draft || business?.current;
      const status = statusFor(location);
      const {label, icon: StatusIcon, className} = locationStatuses[status];
      const draft = draftHealth(location.draft_error);
      const detail = status === 'import' ? 'Tap Rater will retry the Google review import.' : status === 'draft' ? draft?.detail : null;
      const statusLabel = status === 'draft' ? draft?.label || label : label;
      const reviewHref = `/account/reviews?location=${location.id}`;
      const reviewCount = Number(location.review_count) || 0;
      const taskCount = Number(location.active_draft_count) || 0;
      const stopped = status==='ended'||Boolean(location.service_paused);
      const destination = !stopped&&taskCount > 0 ? `${reviewHref}&view=tasks` : reviewHref;
      const name=info?.name||location.business_name, address=info?.address||location.address||'Address not added';
      const place=address.split(',').slice(-3,-1).join(',').trim()||address;
      const showStatus=status!=='serviceActive'&&status!=='connected';
      return <article key={location.id} role="listitem" data-dashboard-row onClick={event=>activateListRow(event,()=>router.push(destination))} className="tr-location-line">
        <div className="min-w-0">
         <div className="flex flex-wrap items-center gap-2"><h3><Link className="hover:underline" href={`/account/profile?location=${location.id}`} onClick={event=>event.stopPropagation()}>{name}</Link></h3>{showStatus&&<span className={`tr-badge ${className}`}><StatusIcon size={14} className="shrink-0" aria-hidden="true"/>{statusLabel}</span>}{business?.draft&&<span className="tr-badge is-brand">Draft</span>}</div>
         <p className="tr-location-meta truncate" title={address}>{place} · {groupOf(location.id)&&<>{groupOf(location.id)!.name} · </>}{reviewCount.toLocaleString()} review{reviewCount===1?'':'s'}{detail&&<> · {detail}</>}</p>
        </div>
        <div className="tr-location-actions">
         {!stopped&&status!=='connect'&&<span className={`tr-location-tasks${taskCount>0?'':' is-done'}`}>{taskCount>0?`${taskCount.toLocaleString()} to review`:'All caught up'}</span>}
         {status==='connect'?<button type="button" className="tr-button-primary whitespace-nowrap" onClick={event=>{event.stopPropagation();setConnecting({id:location.id,name,address:info?.address||location.address});}}>Connect Google</button>
          :<Link className={`${!stopped&&taskCount>0?'tr-button-primary':'tr-button-ghost'} whitespace-nowrap`} href={destination} onClick={event=>event.stopPropagation()}>{stopped?'History':taskCount>0?'Review':'Open'}</Link>}
         <button type="button" className="tr-button-ghost" aria-label={`Settings for ${name}`} onClick={event=>{event.stopPropagation();setError('');setSettingsFor(location);}}>Settings</button>
        </div>
      </article>;
     })}
  </div>}
 {data&&!visible.length&&<div className="rounded-lg border border-line bg-white p-8 text-center text-sm text-muted">{query?'No matching locations.':view==='attention'&&data.locations.length?'No locations need attention.':view==='tasks'&&data.locations.length?'No current reply tasks.':'Add your first location to get started.'}</div>}
 {settingsLocation&&modal(`Settings · ${items.find(b=>b.id===settingsLocation.id)?.current?.name||settingsLocation.business_name}`,(()=>{const l=settingsLocation,business=items.find(b=>b.id===l.id),name=business?.draft?.name||business?.current?.name||l.business_name,status=statusFor(l);return <div className="tr-location-settings-list">
  {l.connected&&status!=='ended'&&<button type="button" onClick={()=>openFromSettings(()=>setAiTarget({id:l.id,name}))}><span>AI replies</span><small>{aiReplyState(l)}</small></button>}
  {notifications[l.id]&&<button type="button" onClick={()=>openFromSettings(()=>setNotifying(l.id))}><span>Email alerts</span><small>{notificationsOn(notifications[l.id])?'On':'Off'}</small></button>}
  {business&&<button type="button" onClick={()=>openFromSettings(()=>setEditing(business))}><span>Edit business details</span><small>Name, address, phone</small></button>}
  {groups?.available&&(data?.locations.length||0)>1&&<button type="button" onClick={()=>openFromSettings(()=>setGrouping(l))}><span>Group</span><small>{groupOf(l.id)?.name||'Not in a group'}</small></button>}
  {status!=='ended'&&l.service_pause_available&&l.google_assignment_exists&&(l.google_enabled||l.service_paused)&&<button type="button" onClick={()=>openFromSettings(()=>setServiceTarget(l))}><span>{l.service_paused?'Resume service':'Pause service'}</span><small>{l.service_paused?'Restart imports and drafting':'Stop imports and drafting'}</small></button>}
  <button type="button" className="is-danger" onClick={()=>openFromSettings(()=>setRemoving(l))}><span>Delete location</span></button>
 </div>;})(),()=>setSettingsFor(null))}
 {aiTarget&&<AiRepliesDialog businessId={aiTarget.id} name={aiTarget.name||data?.locations.find(l=>l.id===aiTarget.id)?.business_name||'Location'} onClose={closeAi} onSaved={()=>{refresh().catch(()=>{});}}/>}
 {notifying&&notifications[notifying]&&<NotificationSettingsDialog name={data?.locations.find(l=>l.id===notifying)?.business_name||items.find(b=>b.id===notifying)?.current?.name||'Location'} email={email} settings={notifications[notifying]} onClose={closeNotifications}/>}
 {grouping&&groups&&<LocationGroupDialog businessId={grouping.id} name={items.find(b=>b.id===grouping.id)?.current?.name||grouping.business_name} groups={groups.groups} onClose={()=>setGrouping(null)} onSaved={message=>{setGrouping(null);setNotice(message);loadGroups().catch(()=>{});}}/>}
 {editing&&<BusinessEditor business={editing} onClose={()=>setEditing(null)} onSaved={(draft,version)=>{setItems(old=>old.map(b=>b.id===editing.id?{...b,draft,version}:b));setEditing(null);setNotice('Business draft saved.');}}/>}
 {adding&&modal('Add location',canAdd?<form className="tr-account-form grid gap-4" onSubmit={add}>{manual?<fieldset disabled={busy} className="grid gap-3"><p className="text-sm text-muted">For a business that isn’t on Google Maps. Review replies need Google; Listings, Facebook and Apple don’t.</p><label>Business name<input name="name" required maxLength={200} autoComplete="organization"/></label><label>Street address<input name="street" maxLength={300} autoComplete="address-line1"/></label><label>Suite or unit <span className="text-muted">(optional)</span><input name="suite" maxLength={100} autoComplete="address-line2"/></label><div className="grid grid-cols-[1fr_96px_112px] gap-2"><label>City<input name="city" maxLength={120} autoComplete="address-level2"/></label><label>State<select name="state" defaultValue="" autoComplete="address-level1" className="w-full rounded border border-line bg-white p-2 text-sm"><option value="">–</option>{usStates.map(code=><option key={code} value={code}>{code}</option>)}</select></label><label>ZIP<input name="zip" inputMode="numeric" pattern="[0-9]{5}(-[0-9]{4})?" maxLength={10} autoComplete="postal-code" title="5-digit ZIP, or ZIP+4"/></label></div><label>Phone<input name="phone" type="tel" maxLength={80} autoComplete="tel"/></label><label>Website<input name="website" maxLength={2048} placeholder="example.com" autoComplete="url"/></label><button type="button" className="justify-self-start text-sm text-brand underline" onClick={()=>setManual(false)}>Search Google Maps instead</button></fieldset>:<fieldset disabled={busy}><SetupBusinessPicker label="Business name" onChange={setSelection}/><button type="button" className="text-sm text-brand underline" onClick={()=>{setSelection(null);setManual(true);}}>Not on Google Maps? Enter it yourself</button></fieldset>}<footer className="flex justify-end gap-2"><button type="button" className="tr-button-ghost" disabled={busy} onClick={()=>{setAdding(false);setManual(false);}}>Cancel</button><button className="tr-button-primary" disabled={busy||(!manual&&!selection)}>{busy?'Adding...':'Add location'}</button></footer></form>:<><p className="mb-4 text-sm">{data?.licenses?.period_locked?`All licences are reserved for this paid period${data.licenses.reserved_until?` until ${new Date(data.licenses.reserved_until).toLocaleDateString()}`:''}. Removed locations keep their licence until a successful renewal. Add a replacement after renewal.`:'All location licences are in use.'}</p><Link className="tr-button-primary" href="/account/packages">Manage licences</Link></>,()=>{setAdding(false);setManual(false);})}
 {connecting&&<ModalDialog labelledBy="connect-location-title" onClose={closeConnecting}><div className="tr-card flex h-[min(620px,90dvh)] w-[min(780px,calc(100vw-32px))] flex-col overflow-hidden p-5"><header className="flex items-start justify-between gap-4"><div><h2 id="connect-location-title" data-dialog-heading tabIndex={-1}>Connect Google</h2><p className="mt-1 text-xs font-semibold">{connecting.name}</p><p className="mt-0.5 text-xs text-muted">{connecting.address}</p></div><button type="button" className="tr-button-ghost" aria-label="Close Google connection" onClick={()=>setConnecting(null)}><X size={18}/></button></header><div className="min-h-0 flex-1 overflow-y-auto"><GoogleConnectionWizard key={connecting.id} businessId={connecting.id} returnTo="locations" compact onClose={closeConnecting} onLinked={async()=>{const id=connecting.id,name=connecting.name;closeConnecting();setActivating({id,name});refresh().catch(()=>{});router.refresh();}}/></div></div></ModalDialog>}
 {activating&&<ActivateRepliesStep businessId={activating.id} name={activating.name} onDone={turnedOn=>{const id=activating.id;setActivating(null);if(turnedOn)setNotice('Review replies are on. New 4★–5★ reviews will be answered automatically.');refresh().catch(()=>{});router.push(`/account/reviews?location=${encodeURIComponent(id)}`);router.refresh();}}/>}
 {serviceTarget&&modal(serviceTarget.service_paused?'Resume service':'Pause service',<><p className="text-sm">{serviceTarget.service_paused?'Resume review imports and drafting for':'Pause review imports and drafting for'} <strong>{serviceTarget.business_name}</strong>?</p><p className="mt-3 text-sm text-muted">{serviceTarget.service_paused?'Your saved settings and remaining allowance will be used.':'Your reviews, drafts and settings will be kept.'} Billing and your location licence stay unchanged. This does not cancel your subscription.</p><p className="mt-3 text-xs"><Link className="text-brand underline" href="/account/packages">View subscription</Link></p><footer className="mt-5 flex justify-end gap-2"><button type="button" className="tr-button-ghost tr-service-control" disabled={busy} onClick={()=>setServiceTarget(null)}>Go back</button><button type="button" className="tr-button-primary tr-service-control" disabled={busy} onClick={toggleService}>{busy?'Saving…':serviceTarget.service_paused?'Resume service':'Pause service'}</button></footer></>,()=>setServiceTarget(null))}
 {removing&&modal('Delete location',<><p className="text-sm">Remove <strong>{removing.business_name}</strong> from Google Reviews? Imports and automation will stop. Your Google listing, stands and orders will stay unchanged. Deleting a location does not cancel a subscription or change billing.</p>{data?.licenses?.period_locked&&<p className="mt-3 text-sm">This location’s licence stays reserved for the rest of the current access period. Deleting it does not make the slot available for another business.</p>}<footer className="mt-5 flex justify-end gap-2"><button className="tr-button-ghost" disabled={busy} onClick={()=>setRemoving(null)}>Cancel</button><button className="tr-button-primary" disabled={busy} onClick={remove}>{busy?'Removing...':'Delete location'}</button></footer></>,()=>setRemoving(null))}
 </section>;
}
