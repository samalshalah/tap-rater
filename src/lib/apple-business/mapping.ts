import {createHash} from 'node:crypto';
import {parseWeeklyHours} from '../google-business/hours';
import type {AppleLocation} from './client';

/** The only fields Tap Rater sends to Apple. Everything else on the Apple location is left exactly as it is. */
export type ManagedFields = {phone:string|null;website:string|null;hours:AppleDayHours[]|null};
export type AppleDayHours = {day:string;times:{startTime:string;endTime:string}[]};
export type ProfileSource = {phone?:string|null;website?:string|null;hours?:string|null};

/** US-style numbers to E.164 (+1XXXXXXXXXX). Anything else is left out rather than guessed. */
export function toE164(value:string|null|undefined):string|null {
 const raw=String(value||'').trim();if(!raw)return null;
 const digits=raw.replace(/\D/g,'');
 if(raw.startsWith('+'))return digits.length>=8&&digits.length<=15?'+'+digits:null;
 if(digits.length===10)return '+1'+digits;
 if(digits.length===11&&digits.startsWith('1'))return '+'+digits;
 return null;
}

export function toWebsite(value:string|null|undefined):string|null {
 const raw=String(value||'').trim();if(!raw)return null;
 try{const url=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw);return ['http:','https:'].includes(url.protocol)&&url.hostname.includes('.')?url.toString():null;}catch{return null;}
}

/**
 * Weekly hours text (as Tap Rater stores Google hours, e.g. "MONDAY: 09:00 – 17:00") to Apple's openingHoursByDay.
 * Days that aren't listed, or say Closed, are closed: Google lists open days only, and Apple's examples leave
 * closed days out too. Overnight hours stay as e.g. 22:00–00:30 (Apple's FAQ).
 * Returns null, so hours are not sent, when a day is open 24 hours or a line can't be read:
 * Apple's docs don't say how to send 24-hour days, so those are set in Apple Business by hand.
 */
export function toAppleHours(text:string|null|undefined):{hours:AppleDayHours[]|null;reason:string|null}{
 if(!String(text||'').trim())return {hours:null,reason:'No hours on the profile'};
 const {days,preserved}=parseWeeklyHours(String(text));
 if(preserved.length)return {hours:null,reason:'Hours have a line Tap Rater cannot read'};
 if(days.some(d=>d.status==='all_day'||d.periods.some(p=>p.close==='24:00'||(p.open==='00:00'&&p.close==='00:00'))))return {hours:null,reason:'Open 24 hours is set in Apple Business by hand'};
 const hours=days.filter(d=>d.status==='open').map(d=>({day:d.day,times:d.periods.map(p=>({startTime:p.open,endTime:p.close}))}));
 return hours.length?{hours,reason:null}:{hours:null,reason:'Every day is closed'};
}

export function managedFromProfile(source:ProfileSource){
 const {hours,reason}=toAppleHours(source.hours);
 return {fields:{phone:toE164(source.phone),website:toWebsite(source.website),hours} as ManagedFields,hoursNote:reason};
}

const normHours=(value:unknown)=>Array.isArray(value)?(value as AppleDayHours[]).map(d=>({day:String(d.day),times:(d.times||[]).map(t=>({startTime:String(t.startTime),endTime:String(t.endTime)}))})).sort((a,b)=>a.day.localeCompare(b.day)):[];
const sameUrl=(a:string|null,b:string|null)=>(a||'').replace(/\/+$/,'').toLowerCase()===(b||'').replace(/\/+$/,'').toLowerCase();

/** What Apple shows today for the managed fields. */
export function managedOnApple(location:AppleLocation):ManagedFields {
 const d=location.locationDetails||{};
 const phones=Array.isArray(d.phoneNumbers)?d.phoneNumbers:[];
 const urls=Array.isArray(d.urls)?d.urls as {url:string;type?:string}[]:[];
 return {
  phone:(phones.find(p=>p.primary)||phones[0])?.phoneNumber||null,
  website:urls.find(u=>u.type==='HOMEPAGE')?.url||null,
  hours:Array.isArray(d.openingHoursByDay)?normHours(d.openingHoursByDay):null,
 };
}

/** Fields where the desired value is known and differs from Apple. Unknown (null) values never count as a change. */
export function changedFields(desired:ManagedFields,apple:ManagedFields):(keyof ManagedFields)[] {
 const out:(keyof ManagedFields)[]=[];
 if(desired.phone&&toE164(apple.phone)!==desired.phone)out.push('phone');
 if(desired.website&&!sameUrl(desired.website,apple.website))out.push('website');
 if(desired.hours&&JSON.stringify(normHours(desired.hours))!==JSON.stringify(normHours(apple.hours)))out.push('hours');
 return out;
}

/** The full location to send back: Apple's current details with only the changed managed fields replaced. */
export function mergeManaged(location:AppleLocation,desired:ManagedFields,fields:(keyof ManagedFields)[]):AppleLocation {
 const details:Record<string,unknown>={...location.locationDetails};
 if(fields.includes('phone')&&desired.phone){
  const phones=Array.isArray(details.phoneNumbers)?details.phoneNumbers as {phoneNumber:string;type?:string;primary?:boolean}[]:[];
  const primary=phones.find(p=>p.primary)||phones[0];
  details.phoneNumbers=[{phoneNumber:desired.phone,type:primary?.type||'LANDLINE',primary:true},...phones.filter(p=>p!==primary&&toE164(p.phoneNumber)!==desired.phone).map(p=>({...p,primary:false}))];
 }
 if(fields.includes('website')&&desired.website){
  const urls=Array.isArray(details.urls)?details.urls as {url:string;type?:string}[]:[];
  details.urls=[{url:desired.website,type:'HOMEPAGE'},...urls.filter(u=>u.type!=='HOMEPAGE')];
 }
 if(fields.includes('hours')&&desired.hours)details.openingHoursByDay=desired.hours;
 return {id:location.id,locationDetails:details as AppleLocation['locationDetails']};
}

/** Fingerprint of what Tap Rater last sent, so an edit made on Apple isn't overwritten until Google changes. */
export function managedHash(desired:ManagedFields){
 return createHash('sha256').update(JSON.stringify({phone:desired.phone,website:desired.website?.replace(/\/+$/,'').toLowerCase()||null,hours:desired.hours?normHours(desired.hours):null})).digest('hex').slice(0,32);
}

export function appleAddress(location:AppleLocation){
 const a=location.locationDetails?.mainAddress?.structuredAddress||{};
 return [a.fullThoroughfare||[a.subThoroughfare,a.thoroughfare].filter(Boolean).join(' '),a.locality,a.administrativeArea,a.postCode].filter(Boolean).join(', ');
}
export function appleName(location:AppleLocation){
 const names=location.locationDetails?.displayNames||[];
 return (names.find(n=>n.primary)||names[0])?.name||'';
}
