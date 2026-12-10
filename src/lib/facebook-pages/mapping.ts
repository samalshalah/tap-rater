import {createHash} from 'node:crypto';
import {parseWeeklyHours} from '../google-business/hours';
import {toE164,toWebsite,type ProfileSource} from '../apple-business/mapping';

/**
 * The only Page fields Tap Rater sends to Facebook: phone, website and regular hours.
 * Facebook updates a Page field by field (POST /{page-id}), so nothing else on the Page is touched.
 */
export type FacebookHours = Record<string,string>;
export type FacebookManaged = {phone:string|null;website:string|null;hours:FacebookHours|null};
export type FacebookPageFields = {id?:string;name?:string;phone?:string;website?:string;hours?:FacebookHours;link?:string};

const dayKeys:Record<string,string>={MONDAY:'mon',TUESDAY:'tue',WEDNESDAY:'wed',THURSDAY:'thu',FRIDAY:'fri',SATURDAY:'sat',SUNDAY:'sun'};

/**
 * Weekly hours text (Tap Rater's Google hours, e.g. "MONDAY: 09:00 – 17:00") to Facebook's hours map:
 * {"mon_1_open":"09:00","mon_1_close":"17:00","mon_2_open":...}. Unlisted or Closed days are closed.
 * Facebook's Page reference: a day open all day is "00:00" to "24:00", and an overnight close cannot pass 6:00am.
 * Returns null (hours are not sent) with a reason when Facebook could not show the hours as Google has them.
 */
export function toFacebookHours(text:string|null|undefined):{hours:FacebookHours|null;reason:string|null}{
 if(!String(text||'').trim())return {hours:null,reason:'No hours on the profile'};
 const {days,preserved}=parseWeeklyHours(String(text));
 if(preserved.length)return {hours:null,reason:'Hours have a line Tap Rater cannot read'};
 const hours:FacebookHours={};
 for(const day of days){
  const key=dayKeys[day.day];
  const periods=day.status==='all_day'?[{open:'00:00',close:'24:00',nextDay:false}]:day.status==='open'?[...day.periods].sort((a,b)=>a.open.localeCompare(b.open)):[];
  if(periods.length>2)return {hours:null,reason:'Facebook shows at most two opening periods a day'};
  for(const [i,p] of periods.entries()){
   if(p.nextDay&&p.close!=='24:00'&&p.close>='06:00')return {hours:null,reason:'Facebook can’t show closing after 6:00am'};
   hours[`${key}_${i+1}_open`]=p.open;
   hours[`${key}_${i+1}_close`]=p.close==='00:00'&&p.nextDay?'24:00':p.close;
  }
 }
 return Object.keys(hours).length?{hours,reason:null}:{hours:null,reason:'Every day is closed'};
}

export function facebookManagedFromProfile(source:ProfileSource){
 const {hours,reason}=toFacebookHours(source.hours);
 return {fields:{phone:toE164(source.phone),website:toWebsite(source.website),hours} as FacebookManaged,hoursNote:reason};
}

const normHours=(value:unknown)=>value&&typeof value==='object'?Object.fromEntries(Object.entries(value as Record<string,unknown>).map(([k,v])=>[k,String(v)]).sort(([a],[b])=>a.localeCompare(b))):{};
const sameUrl=(a:string|null|undefined,b:string|null|undefined)=>(a||'').trim().replace(/\/+$/,'').replace(/^https?:\/\//i,'').toLowerCase()===(b||'').trim().replace(/\/+$/,'').replace(/^https?:\/\//i,'').toLowerCase();

/** Fields where the desired value is known and differs from the Page. Unknown (null) values never count as a change. */
export function facebookChanges(desired:FacebookManaged,page:FacebookPageFields):(keyof FacebookManaged)[]{
 const out:(keyof FacebookManaged)[]=[];
 if(desired.phone&&toE164(page.phone)!==desired.phone)out.push('phone');
 if(desired.website&&!sameUrl(desired.website,page.website))out.push('website');
 if(desired.hours&&JSON.stringify(normHours(desired.hours))!==JSON.stringify(normHours(page.hours)))out.push('hours');
 return out;
}

/** The POST body: only the fields that changed. */
export function facebookUpdate(desired:FacebookManaged,fields:(keyof FacebookManaged)[]){
 const body:Record<string,unknown>={};
 for(const field of fields)if(desired[field])body[field]=desired[field];
 return body;
}

/** Fingerprint of what Tap Rater last sent, so an edit made on Facebook isn't overwritten until Google changes. */
export function facebookHash(desired:FacebookManaged){
 return createHash('sha256').update(JSON.stringify({phone:desired.phone,website:desired.website?.replace(/\/+$/,'').toLowerCase()||null,hours:desired.hours?normHours(desired.hours):null})).digest('hex').slice(0,32);
}
