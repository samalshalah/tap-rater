"use client";
import {WorkspaceDetails} from './workspace-details';
import {useState,useId,useMemo,useEffect,type FormEvent} from 'react';
import {findDirectory} from '@/lib/directory-catalog';
import {Globe,MapPin,Pencil,Plus,Info,Search} from 'lucide-react';

import {buildDirectoryRows,filterDirectoryRows,summarizeDirectoryRows,profileFacts,labels,empty,type Edit,type DirectoryLocation,type DirectoryRecord} from './directory-model';
export type {DirectoryLocation,DirectoryRecord} from './directory-model';
import {DirectoryTable} from './directory-table';
import {DirectoryProfileDialog} from './directory-profile-dialog';
import {DirectoryCheckDialog} from './directory-check-dialog';
import {DirectoryDetailDialog} from './directory-detail-dialog';
type ScanSummary={business_id:string;created_at:string;found:number;needs_update:number;not_found:number};
type ScanResult={found:number;needsUpdate:number;notFound:string[];checked:number;searchResults?:number;bing?:{websitePosition:number|null;mentions:number;results:number}|null};
/** ChatGPT searches the web with Bing, so say whether Bing finds the business for its own name. */
export const bingNotice=(b:ScanResult['bing'])=>!b?'':b.websitePosition?` Bing shows your website at #${b.websitePosition} for your name.`:b.mentions?` Bing finds pages about you, but not your website. Claim your free Bing Places listing (it can import your Google profile).`:` Bing doesn't find you for your own name yet. Claim your free Bing Places listing (it can import your Google profile) — ChatGPT searches with Bing.`;
/** Search cost per location scan (10 Google searches), shown before Scan all runs. */
export const scanCostUsd=0.04;
const scanCooldownMs=20*3600_000;
/** Which locations Scan all will scan: named locations not scanned in the last 20 hours. */
export function planScanAll(locations:DirectoryLocation[],scans:ScanSummary[],now=Date.now()){
 const recent=(id:string)=>scans.some(s=>s.business_id===id&&now-new Date(s.created_at).getTime()<scanCooldownMs);
 const named=locations.filter(l=>l.business_name?.trim());
 return {due:named.filter(l=>!recent(l.id)),skipped:named.filter(l=>recent(l.id))};
}
export const scanAllConfirm=(due:number,skipped:number)=>`Scan ${due} location${due===1?'':'s'}?\n\nThis costs about $${(due*scanCostUsd).toFixed(2)} in search fees (about $${scanCostUsd.toFixed(2)} per location).${skipped?` ${skipped} already scanned today ${skipped===1?'is':'are'} skipped.`:''}\n\nEach location takes up to 40 seconds. Keep this page open until it finishes.`;
const scanNotice=(r:unknown)=>{const s=r as ScanResult;return `Scan done: ${s.found} found${s.needsUpdate?`, ${s.needsUpdate} need updates`:''}, ${s.notFound.length} of ${s.checked} directories not found${typeof s.searchResults==='number'?` in ${s.searchResults} Google results`:' in Google results'}.${bingNotice(s.bing)}`;};
export function DirectoryManager({locations,records,scans=[],save,busy}:{locations:DirectoryLocation[];records:DirectoryRecord[];scans?:ScanSummary[];save:(body:unknown,notice?:string|((result:unknown)=>string))=>Promise<unknown>;busy:boolean}){
 const [tab,setTab]=useState<'listings'|'corrections'>('listings'),[detail,setDetail]=useState<DirectoryRecord&{location:DirectoryLocation}|null>(null);
 const [filter,setFilter]=useState(''),[query,setQuery]=useState(''),[edit,setEdit]=useState<Edit|null>(null),[profile,setProfile]=useState<DirectoryLocation|null>(null);
 // One location at a time: every directory for every location at once is too long to read.
 const [focusId,setFocusId]=useState(locations[0]?.id||'');
 const focused=useMemo(()=>{const one=locations.find(l=>l.id===focusId)||locations[0];return one?[one]:[];},[locations,focusId]);
 const rows=useMemo(()=>buildDirectoryRows(focused,records),[focused,records]);
 // Back from Facebook Login (?facebook=...): reopen the Facebook window to choose the Page.
 const facebookRow=rows.find(r=>findDirectory(r.directory)?.id==='facebook');
 useEffect(()=>{if(facebookRow&&new URL(window.location.href).searchParams.has('facebook'))setDetail(current=>current||facebookRow);},[facebookRow]);
 const shown=useMemo(()=>filterDirectoryRows(rows,tab,filter,query),[rows,tab,filter,query]);
 const {checked,counts}=useMemo(()=>summarizeDirectoryRows(rows),[rows]);
 const [scanning,setScanning]=useState('');
 const scanPlan=useMemo(()=>planScanAll(locations,scans),[locations,scans]);
 async function scanAll(){
  const {due,skipped}=scanPlan;if(!due.length||scanning)return;
  if(!window.confirm(scanAllConfirm(due.length,skipped.length)))return;
  let found=0,needsUpdate=0,failed=0;
  for(let i=0;i<due.length;i++){
   setScanning(`Scanning ${i+1} of ${due.length}…`);
   const last=i===due.length-1;
   const r=await save({action:'scanListings',businessId:due[i].id},(result)=>{const s=result as ScanResult;found+=s.found;needsUpdate+=s.needsUpdate;return last?`Scan all done: ${due.length-failed} of ${due.length} locations scanned · ${found} listings found · ${needsUpdate} need updates.`:`Scanned ${i+1} of ${due.length}…`;});
   if(!r)failed++;
  }
  setScanning('');
 }
 function start(d:Edit){setEdit({...d});setProfile(null);}
 async function saveRecord(e:FormEvent){e.preventDefault();if(!edit)return;const result=await save({action:'saveListing',businessId:edit.business_id,directory:edit.directory,status:edit.status,listingUrl:edit.listing_url,listedName:edit.listed_name,listedAddress:edit.listed_address,listedPhone:edit.listed_phone,listedWebsite:edit.listed_website,notes:edit.notes,checked:Boolean(edit.checked_at),version:edit.version});if(result)setEdit(null);}
 async function saveProfile(e:FormEvent){e.preventDefault();if(!profile)return;const result=await save({action:'updateLocation',businessId:profile.id,name:profile.business_name,address:profile.address||'',phone:profile.phone||'',website:profile.website_url||'',category:profile.local_category,description:profile.local_description,hours:profile.local_hours,version:profile.local_profile_version});if(result)setProfile(null);}
 return <div className="tr-marketing-feature tr-directory-feature">
  {locations.length>1&&<div className="tr-listing-scan tr-listing-scan-all"><span>{scanning||(scanPlan.due.length?`${scanPlan.due.length} location${scanPlan.due.length===1?'':'s'} ready to scan · about $${(scanPlan.due.length*scanCostUsd).toFixed(2)}${scanPlan.skipped.length?` · ${scanPlan.skipped.length} scanned today`:''}`:'Every location was scanned today. Results update once a day.')}</span><button type="button" className="tr-button-primary" disabled={busy||Boolean(scanning)||!scanPlan.due.length} onClick={scanAll}><Search size={14}/>{scanning?'Scanning…':'Scan all locations'}</button></div>}
  {locations.length>1&&<label className="tr-listing-location"><span>Location</span><select aria-label="Choose a location" value={focused[0]?.id||''} onChange={e=>{setFocusId(e.target.value);setEdit(null);setProfile(null);setDetail(null);}}>{locations.map(l=><option key={l.id} value={l.id}>{l.business_name}{l.address?` · ${l.address}`:''}</option>)}</select></label>}
  <div className="tr-listing-profiles">{focused.map(l=>{const facts=profileFacts(l),fields=[facts.business_name,facts.address,facts.phone,facts.website_url,facts.category,facts.description,facts.hours],complete=fields.filter(v=>v?.trim()).length;return <article key={l.id} className="tr-listing-profile"><div className="tr-listing-profile-title"><span className="tr-directory-icon"><Globe size={20}/></span><div><h2>{locations.length===1?'Directory profile':l.business_name}</h2>{locations.length>1&&<p><MapPin size={13}/>{facts.address||'Address not set'}</p>}</div>{l.connected?<a className="tr-button-ghost" href={"/account/profile?location="+encodeURIComponent(l.id)}><Pencil size={13}/>Business profile</a>:<button className="tr-button-ghost" onClick={()=>{setProfile({...l});setEdit(null);}}><Pencil size={13}/>Edit business info</button>}</div><footer><span>{facts.category||'Category not set'}</span><div><progress value={complete} max={7} aria-label={l.business_name+' profile completeness'}/><span>{Math.round(complete/7*100)}% complete</span><ListingInfo label="Profile completeness">Based on seven fields: name, address, phone, website, category, description and hours.{l.connected?' Blank fields use what your Google profile shows.':''} This is profile completeness, not directory distribution progress.</ListingInfo></div><button onClick={()=>start({...empty,business_id:l.id})}><Plus size={13}/>Add directory</button></footer>{(()=>{const scan=scans.find(s=>s.business_id===l.id),recent=Boolean(scan&&Date.now()-new Date(scan.created_at).getTime()<20*3600_000);return <div className="tr-listing-scan"><span>{scan?<>Last scan {new Date(scan.created_at).toLocaleDateString()} · <strong>{scan.found}</strong> found · <strong>{scan.needs_update}</strong> need updates · {scan.not_found} not found in Google</>:'Not scanned yet. A scan looks for this location on about 40 directories in Google results.'}</span><button type="button" className="tr-button-primary" disabled={busy||recent||!l.business_name} title={recent?'Results update once a day.':undefined} onClick={()=>save({action:'scanListings',businessId:l.id},scanNotice)}><Search size={14}/>{recent?'Scanned today':'Scan listings'}</button></div>;})()}</article>})}</div>
  <nav className="tr-listing-tabs" aria-label="Directory views">{(['listings','corrections'] as const).map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t==='listings'?'Listings':'Corrections'}</button>)}</nav>
  <section className="tr-listing-summary" aria-label="Directory status summary"><div className="tr-listing-summary-total"><strong>{rows.length}</strong><span>Directory records</span><ListingInfo label="Directory coverage">Directories tracked for the selected location. A record does not mean a listing is connected.</ListingInfo></div><div className="tr-listing-status-counts">{Object.entries(labels).map(([status,label])=><button key={status} onClick={()=>{setTab('listings');setFilter(status);}}><span className={'tr-listing-dot status-'+status}/><span>{label}</span><strong>{counts[status]||0}</strong></button>)}</div><div className="tr-listing-summary-note"><WorkspaceDetails label={`${checked} of ${rows.length} checked`} title="Directory tracking details"><p>Scan listings searches Google for this location on about 40 directories and compares the name and phone. It fills directories you haven't checked yourself and never overwrites your own checks. “Not found” means not found in Google's results, which usually but not always means the listing is missing.</p><p>Nothing is sent to any directory. Automatic directory updates are not available yet.</p><p>Approved corrections remain drafts. Changes stay as drafts for approval.</p></WorkspaceDetails></div></section>
  {profile&&<DirectoryProfileDialog profile={profile} setProfile={setProfile} busy={busy} saveProfile={saveProfile}/>}
  <div className="tr-listing-toolbar"><div className="tr-listing-filters" aria-label="Listing status filters">{[['','All'],...Object.entries(labels)].map(([value,label])=><button key={value} aria-pressed={filter===value} onClick={()=>setFilter(value)}>{label}</button>)}</div><label><Search size={14}/><input aria-label="Search directories or locations" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search directories"/></label></div>
  {edit&&<DirectoryCheckDialog edit={edit} setEdit={setEdit} busy={busy} saveRecord={saveRecord} locations={locations}/>}
  <DirectoryTable tab={tab} shown={shown} locationCount={focused.length} setDetail={setDetail}/>
  {detail&&<DirectoryDetailDialog detail={detail} setDetail={setDetail} busy={busy} start={start} save={save}/>}

 </div>;
}

function ListingInfo({label,children}:{label:string;children:React.ReactNode}){const id=useId(),[open,setOpen]=useState(false);return <span className={'tr-listing-info'+(open?' is-open':'')}><button type="button" aria-label={label} aria-describedby={id} aria-expanded={open} onClick={()=>setOpen(!open)} onBlur={()=>setOpen(false)} onKeyDown={e=>{if(e.key==='Escape'){setOpen(false);e.currentTarget.blur();}}}><Info size={13}/></button><span id={id} role="tooltip">{children}</span></span>;}
