"use client";
import {useMemo,useState} from 'react';
import Link from 'next/link';
import {Search} from 'lucide-react';

type PickerLocation={id:string;business_name:string;address:string|null;connected:boolean;review_count?:number|string|null};

/** Short place for a row: "Winchester, VA 22601" from a full street address. */
export function shortPlace(address:string|null){const a=(address||'').trim();if(!a)return 'Address not added';return a.split(',').slice(-3,-1).join(',').trim()||a;}

/** Connected locations first (A–Z), then the ones that still need Google. */
export function sortForPicker<T extends PickerLocation>(locations:T[]){
 return [...locations].sort((a,b)=>Number(b.connected)-Number(a.connected)||a.business_name.localeCompare(b.business_name)||(a.address||'').localeCompare(b.address||''));
}

/** Compact "choose a location" list, same rows as the Locations page. Only Google-connected locations open. */
export function LocationPicker({locations,choose,title,hint}:{locations:PickerLocation[];choose:(id:string)=>void;title:string;hint:string}){
 const [query,setQuery]=useState('');
 const rows=useMemo(()=>{const q=query.trim().toLowerCase();return sortForPicker(locations).filter(l=>!q||`${l.business_name} ${l.address||''}`.toLowerCase().includes(q));},[locations,query]);
 return <section className="tr-card tr-location-picker" aria-label={title}>
  <header><div><h2>{title}</h2><p>{hint}</p></div>{locations.length>8&&<label><Search size={14} aria-hidden="true"/><input aria-label="Search locations" value={query} placeholder="Search locations" onChange={e=>setQuery(e.target.value)}/></label>}</header>
  <div role="list">{rows.map(l=>{const reviews=Number(l.review_count)||0;return <article key={l.id} role="listitem" className={'tr-location-line'+(l.connected?'':' is-muted')} onClick={()=>l.connected&&choose(l.id)}>
   <div className="min-w-0"><h3>{l.business_name}</h3><p className="tr-location-meta truncate" title={l.address||undefined}>{shortPlace(l.address)}{l.connected?` · ${reviews.toLocaleString()} review${reviews===1?'':'s'}`:' · Not connected to Google'}</p></div>
   <div className="tr-location-actions">{l.connected?<button type="button" className="tr-button-ghost" onClick={e=>{e.stopPropagation();choose(l.id);}}>Open</button>:<Link className="tr-button-ghost whitespace-nowrap" href="/account/locations" onClick={e=>e.stopPropagation()}>Connect in Locations</Link>}</div>
  </article>;})}{!rows.length&&<p className="tr-location-picker-empty">No locations match “{query}”.</p>}</div>
 </section>;
}
