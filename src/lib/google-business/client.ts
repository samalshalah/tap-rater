import { z } from "zod";
import {metricNames,performanceSchema,type ProfileFields} from './profile-data';
import type {BusinessDetails} from './business-details';
import {serviceLabel} from './services';

const accountSchema = z.object({ name: z.string(), accountName: z.string().optional(), type: z.string().optional() });
const locationSchema = z.object({ name: z.string(), title: z.string().optional(), storefrontAddress:z.object({addressLines:z.array(z.string()).optional(),locality:z.string().optional(),administrativeArea:z.string().optional(),postalCode:z.string().optional()}).optional() });
const replySchema = z.object({ comment: z.string().optional(), updateTime: z.string().optional() });
const reviewSchema = z.object({
  reviewId: z.string(), name: z.string().optional(),
  reviewer: z.object({ displayName: z.string().optional(), isAnonymous: z.boolean().optional() }).optional(),
  starRating: z.enum(["STAR_RATING_UNSPECIFIED", "ONE", "TWO", "THREE", "FOUR", "FIVE"]),
  comment: z.string().optional(), createTime: z.string().optional(), updateTime: z.string().optional(),
  reviewReply: replySchema.optional(),
});
export type GoogleReview = z.infer<typeof reviewSchema>;
export type GoogleBusinessErrorCode = "reconnect" | "access_denied" | "not_found" | "quota" | "unavailable" | "invalid_response";
export class GoogleBusinessError extends Error {
  /** Google's machine reason (e.g. PUBSUB_TOPIC_NOT_IN_CALLER_PROJECT), when it sent one. Never the raw body. */
  public reason?: string;
  constructor(public readonly code: GoogleBusinessErrorCode, public readonly status: number) {
    super({ not_found: "Google could not find the requested business information. Check that your Google account owns or manages this business, then reconnect and select the business again.", reconnect: "Reconnect your Google account.", access_denied: "Google denied access. Check API approval, enabled APIs, and business permissions.", quota: "Google request quota is unavailable or exhausted. Check the project quota before retrying.", unavailable: "Google Business Profile is temporarily unavailable.", invalid_response: "Google returned an unexpected response." }[code]);
    this.name = "GoogleBusinessError";
  }
}

/** The ErrorInfo reason from a Google error body ("PUBSUB_TOPIC_NOT_IN_CALLER_PROJECT"), or undefined. */
export async function errorReason(response: Response) {
  try {
    const body = (await response.json()) as { error?: { details?: { reason?: unknown }[] } };
    const reason = body?.error?.details?.map((d) => d?.reason).find((r) => typeof r === "string" && /^[A-Z][A-Z0-9_]{2,80}$/.test(r));
    return typeof reason === "string" ? reason : undefined;
  } catch { return undefined; }
}

function resource(value: string, pattern: RegExp): string {
  if (!pattern.test(value)) throw new Error("Invalid Google Business Profile resource name.");
  return value;
}

export function displayHours(periods:unknown[],special=false):string {
 const time=(v:unknown)=>{const t=v as {hours?:number;minutes?:number}|undefined;return `${String(t?.hours||0).padStart(2,'0')}:${String(t?.minutes||0).padStart(2,'0')}`;};
 const date=(v:unknown)=>{const d=v as {year:number;month:number;day:number}|undefined;return d?`${d.year}-${String(d.month).padStart(2,'0')}-${String(d.day).padStart(2,'0')}`:'';};
 return periods.map(value=>{const p=value as Record<string,unknown>;return special?`${date(p.startDate)}${p.endDate&&date(p.endDate)!==date(p.startDate)?' – '+date(p.endDate):''}: ${p.closed?'Closed':time(p.openTime)+' – '+time(p.closeTime)}`:`${String(p.openDay||'')}: ${time(p.openTime)} – ${time(p.closeTime)}${p.closeDay!==p.openDay?' ('+String(p.closeDay)+')':''}`;}).join('\n');
}

/** Server-side transport only. The caller must authorize the account/location for its tenant.
 * No automatic write retries: a timed-out reply may already have been published by Google. */
export function createGoogleBusinessClient(accessToken: string, fetcher: typeof fetch = fetch) {
  if (!accessToken.trim()) throw new Error("A Google access token is required.");
  async function request<S extends z.ZodTypeAny>(url: URL, schema: S, body?: Record<string,unknown>, method: 'PUT'|'PATCH'|'POST'='PUT'): Promise<z.output<S>> {
    let response: Response;
    try {
      response = await fetcher(url, {
        method: body ? method : "GET", cache: "no-store", redirect: "manual",
        signal: AbortSignal.timeout(15_000),
        headers: { Authorization: `Bearer ${accessToken}`, ...(body ? { "Content-Type": "application/json" } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    } catch { throw new GoogleBusinessError("unavailable", 0); }
    if (!response.ok) {
      const code = response.status === 401 ? "reconnect" : response.status === 403 ? "access_denied" : response.status === 404 ? "not_found" : response.status === 429 ? "quota" : "unavailable";
      // Never surface Google's raw body: it can contain account or credential details. Only the uppercase reason code is kept.
      const error = new GoogleBusinessError(code, response.status);
      // Only a 400 carries a reason worth acting on (e.g. a Pub/Sub topic in the wrong Cloud project).
      if (response.status === 400) error.reason = await errorReason(response);
      throw error;
    }
    try { return schema.parse(await response.json()); }
    catch { throw new GoogleBusinessError("invalid_response", response.status); }
  }
  return {
    async updateProfile(location:string,body:Record<string,unknown>,updateMask:string[]) {
      const url=new URL(`https://mybusinessbusinessinformation.googleapis.com/v1/${resource(location,/^locations\/[A-Za-z0-9_-]+$/)}`);
      if(!updateMask.length)throw new Error('No profile changes to publish.');
      url.searchParams.set('updateMask',updateMask.join(','));
      const result=await request(url,z.object({name:z.string()}).passthrough(),body,'PATCH');
      if(result.name!==location)throw new GoogleBusinessError('invalid_response',200);
      return result;
    },
    async getProfileFields(location:string,fields:string[]) {
      const url=new URL(`https://mybusinessbusinessinformation.googleapis.com/v1/${resource(location,/^locations\/[A-Za-z0-9_-]+$/)}`);
      url.searchParams.set('readMask',['name',...fields].join(','));
      const result=await request(url,z.object({name:z.string()}).passthrough());
      if(result.name!==location)throw new GoogleBusinessError('invalid_response',200);
      return result;
    },
    /** What Maps and Search show (may include Google's own edits) and which fields differ from the owner's version. */
    async getGoogleUpdated(location:string,fields:string[]) {
      const url=new URL(`https://mybusinessbusinessinformation.googleapis.com/v1/${resource(location,/^locations\/[A-Za-z0-9_-]+$/)}:getGoogleUpdated`);
      if(!fields.length||fields.some(f=>!/^[a-zA-Z.]+$/.test(f)))throw new Error('Invalid profile fields.');
      url.searchParams.set('readMask',['name',...fields].join(','));
      const data=await request(url,z.object({location:z.object({name:z.string()}).passthrough(),diffMask:z.string().optional(),pendingMask:z.string().optional()}));
      if(data.location.name!==location)throw new GoogleBusinessError('invalid_response',200);
      const mask=(v?:string)=>(v||'').split(',').map(s=>s.trim()).filter(Boolean);
      return {location:data.location as Record<string,unknown>,diffMask:mask(data.diffMask),pendingMask:mask(data.pendingMask)};
    },
    async listCategories(regionCode:string,query:string,pageToken='') {
      if(!/^[A-Z]{2}$/.test(regionCode)||query.length>100||/[\r\n=<>"\\]/.test(query)||pageToken.length>2048)throw new Error('Invalid category search.');
      const url=new URL('https://mybusinessbusinessinformation.googleapis.com/v1/categories');
      for(const [key,value] of Object.entries({regionCode,languageCode:'en',view:'BASIC',pageSize:'100',...(query?{filter:`displayName=${query}`} : {}),...(pageToken?{pageToken}: {})}))url.searchParams.set(key,value);
      return request(url,z.object({categories:z.array(z.object({name:z.string(),displayName:z.string()})).default([]),nextPageToken:z.string().optional()}));
    },
    async getBusinessDetails(parent:string):Promise<BusinessDetails> {
      resource(parent,/^accounts\/[A-Za-z0-9_-]+\/locations\/[A-Za-z0-9_-]+$/);
      const location=parent.split('/').slice(-2).join('/');
      const url=new URL(`https://mybusinessbusinessinformation.googleapis.com/v1/${location}`);
      url.searchParams.set('readMask','name,storefrontAddress,phoneNumbers,categories,serviceArea,latlng,openInfo,moreHours,serviceItems');
      const data=await request(url,z.object({name:z.string(),storefrontAddress:z.object({addressLines:z.array(z.string()).optional(),locality:z.string().optional(),administrativeArea:z.string().optional(),postalCode:z.string().optional(),regionCode:z.string().optional()}).optional(),phoneNumbers:z.object({additionalPhones:z.array(z.string()).optional()}).optional(),categories:z.object({primaryCategory:z.object({name:z.string()}).optional(),additionalCategories:z.array(z.object({name:z.string()})).optional()}).optional(),serviceArea:z.object({businessType:z.string().optional(),places:z.object({placeInfos:z.array(z.object({placeName:z.string().optional()})).optional()}).optional()}).optional(),latlng:z.object({latitude:z.number(),longitude:z.number()}).optional(),openInfo:z.object({status:z.enum(['OPEN','CLOSED_TEMPORARILY','CLOSED_PERMANENTLY']).optional()}).optional(),moreHours:z.array(z.object({hoursTypeId:z.string(),periods:z.array(z.unknown()).optional()})).optional(),serviceItems:z.array(z.record(z.string(),z.unknown())).max(300).optional()}));
      if(data.name!==location)throw new GoogleBusinessError('invalid_response',200);
      const a=data.storefrontAddress;
      const result:BusinessDetails={street:(a?.addressLines||[]).join('\n'),city:a?.locality||'',region:a?.administrativeArea||'',postalCode:a?.postalCode||'',country:a?.regionCode||'',additionalPhones:(data.phoneNumbers?.additionalPhones||[]).join('\n'),categoryIds:[data.categories?.primaryCategory?.name,...(data.categories?.additionalCategories||[]).map(c=>c.name)].filter((v):v is string=>Boolean(v)),serviceAreas:(data.serviceArea?.places?.placeInfos||[]).map(p=>p.placeName).filter(Boolean).join('\n'),addressVisibility:data.serviceArea?.businessType==='CUSTOMER_LOCATION_ONLY'?'hidden':a?'visible':'unknown',openStatus:data.openInfo?.status||'unknown',latitude:data.latlng?.latitude,longitude:data.latlng?.longitude,moreHours:(data.moreHours||[]).map(h=>h.hoursTypeId+'\n'+displayHours(h.periods||[])).join('\n\n'),services:(data.serviceItems||[]).map(serviceLabel).filter(Boolean).join('\n'),serviceItems:data.serviceItems||[]};
      const [attributes,media]=await Promise.allSettled([
        request(new URL(`https://mybusinessbusinessinformation.googleapis.com/v1/${location}/attributes`),z.object({attributes:z.array(z.object({name:z.string(),values:z.array(z.union([z.string(),z.number(),z.boolean()])).optional(),repeatedEnumValue:z.object({setValues:z.array(z.string()).optional()}).optional(),uriValues:z.array(z.object({uri:z.string()})).optional()})).default([])})),
        (async()=>{const items:NonNullable<BusinessDetails['media']>=[];let token:string|undefined;const seen=new Set<string>();do{const u=new URL(`https://mybusiness.googleapis.com/v4/${parent}/media`);u.searchParams.set('pageSize','100');if(token)u.searchParams.set('pageToken',token);const page=await request(u,z.object({mediaItems:z.array(z.object({name:z.string(),googleUrl:z.string().optional(),thumbnailUrl:z.string().optional(),mediaFormat:z.string().optional(),description:z.string().optional(),locationAssociation:z.object({category:z.string().optional()}).optional()})).default([]),nextPageToken:z.string().optional()}));for(const item of page.mediaItems){if(item.googleUrl&&/^https?:\/\//i.test(item.googleUrl))items.push({name:item.name,url:item.googleUrl,thumbnail:item.thumbnailUrl,format:item.mediaFormat||'PHOTO',category:item.locationAssociation?.category||'ADDITIONAL',description:item.description});}token=page.nextPageToken;if(token&&seen.has(token))throw new GoogleBusinessError('invalid_response',200);if(token)seen.add(token);}while(token&&items.length<1000);return {items:items.slice(0,1000),partial:Boolean(token)};})()
      ]);
      if(attributes.status==='fulfilled'){
        const label=(name:string)=>{const key=name.split('/').pop()!;const labels:Record<string,string>={pay_debit_card:'Debit cards',pay_credit_card:'Credit cards',pay_credit_card_types_accepted:'Accepted credit cards',pay_check:'Checks',pay_mobile_nfc:'Contactless mobile payments',requires_cash_only:'Cash only'};const text=labels[key]||key.replace(/_/g,' ');return text.charAt(0).toUpperCase()+text.slice(1);};
        const value=(a:typeof attributes.value.attributes[number])=>[...(a.values||[]).map(v=>v===true?'Yes':v===false?'No':String(v)),...(a.repeatedEnumValue?.setValues||[]),...(a.uriValues||[]).map(v=>v.uri)].join(', ');
        result.attributes=attributes.value.attributes.map(a=>`${label(a.name)}: ${value(a)}`).join('\n');
        result.paymentMethods=attributes.value.attributes.filter(a=>/payment|pay_|cash_only/i.test(a.name)).map(a=>`${label(a.name)}: ${value(a)}`).join('\n');
        result.socialLinks=attributes.value.attributes.filter(a=>/facebook|instagram|twitter|tiktok|youtube|linkedin|pinterest|social/i.test(a.name)).flatMap(a=>(a.uriValues||[]).map(v=>v.uri)).join('\n');result.attributesStatus='complete';
      }else result.attributesStatus='unavailable';
      if(media.status==='fulfilled'){result.media=media.value.items;result.mediaStatus=media.value.partial?'partial':'complete';result.logo=result.media.find(m=>['PROFILE','LOGO'].includes(m.category))?.url||'';result.cover=result.media.find(m=>m.category==='COVER')?.url||'';}else result.mediaStatus='unavailable';
      return result;
    },
    async getMapAnchor(location:string) {
      const url=new URL(`https://mybusinessbusinessinformation.googleapis.com/v1/${resource(location,/^locations\/[A-Za-z0-9_-]+$/)}`);
      url.searchParams.set('readMask','name,title,latlng,metadata');
      const data=await request(url,z.object({name:z.string(),title:z.string(),latlng:z.object({latitude:z.number().min(-80).max(80),longitude:z.number().min(-180).max(180)}).optional(),metadata:z.object({placeId:z.string().optional()}).optional()}));
      if(data.name!==location)throw new GoogleBusinessError('invalid_response',200);
      return {title:data.title,latitude:data.latlng?.latitude,longitude:data.latlng?.longitude,placeId:data.metadata?.placeId};
    },
    async getProfile(location:string):Promise<ProfileFields> {
      const url=new URL(`https://mybusinessbusinessinformation.googleapis.com/v1/${resource(location,/^locations\/[A-Za-z0-9_-]+$/)}`);
      url.searchParams.set('readMask','name,title,storefrontAddress,phoneNumbers,websiteUri,categories,profile,regularHours,specialHours');
      const data=await request(url,z.object({name:z.string(),title:z.string(),storefrontAddress:z.object({addressLines:z.array(z.string()).optional(),locality:z.string().optional(),administrativeArea:z.string().optional(),postalCode:z.string().optional(),regionCode:z.string().optional()}).optional(),phoneNumbers:z.object({primaryPhone:z.string().optional()}).optional(),websiteUri:z.string().optional(),categories:z.object({primaryCategory:z.object({displayName:z.string()}).optional(),additionalCategories:z.array(z.object({displayName:z.string()})).optional()}).optional(),profile:z.object({description:z.string().optional()}).optional(),regularHours:z.object({periods:z.array(z.unknown()).optional()}).optional(),specialHours:z.object({specialHourPeriods:z.array(z.unknown()).optional()}).optional()}));
      if(data.name!==location)throw new GoogleBusinessError('invalid_response',200);
      const a=data.storefrontAddress;
      return {name:data.title,address:[...(a?.addressLines||[]),a?.locality,a?.administrativeArea,a?.postalCode,a?.regionCode].filter(Boolean).join(', '),phone:data.phoneNumbers?.primaryPhone||'',website:data.websiteUri||'',categories:[data.categories?.primaryCategory?.displayName,...(data.categories?.additionalCategories||[]).map(c=>c.displayName)].filter(Boolean).join('\n'),description:data.profile?.description||'',hours:displayHours(data.regularHours?.periods||[]),specialHours:displayHours(data.specialHours?.specialHourPeriods||[],true)};
    },
    getPerformance(location:string,start:string,end:string) {
      const url=new URL(`https://businessprofileperformance.googleapis.com/v1/${resource(location,/^locations\/[A-Za-z0-9_-]+$/)}:fetchMultiDailyMetricsTimeSeries`);
      for(const metric of metricNames)url.searchParams.append('dailyMetrics',metric);
      for(const [key,value] of [['start_date',start],['end_date',end]]){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new Error('Invalid reporting date');const parts=value.split('-');['year','month','day'].forEach((part,i)=>url.searchParams.set(`dailyRange.${key}.${part}`,String(Number(parts[i]))));}
      return request(url,performanceSchema);
    },
    listAccounts(pageToken?: string, parentAccount?: string) {
      const url = new URL("https://mybusinessaccountmanagement.googleapis.com/v1/accounts");
      if (parentAccount) url.searchParams.set("parentAccount", resource(parentAccount, /^accounts\/[A-Za-z0-9_-]+$/));
      if (pageToken) url.searchParams.set("pageToken", pageToken);
      return request(url, z.object({ accounts: z.array(accountSchema).default([]), nextPageToken: z.string().optional() }));
    },
    listLocations(account: string, pageToken?: string, includePlaceId = false) {
      const url = new URL(`https://mybusinessbusinessinformation.googleapis.com/v1/${resource(account, /^accounts\/[A-Za-z0-9_-]+$/)}/locations`);
      url.searchParams.set("readMask", includePlaceId ? "name,title,storefrontAddress,metadata" : "name,title,storefrontAddress");
      url.searchParams.set("pageSize", "100");
      if (pageToken) url.searchParams.set("pageToken", pageToken);
      return request(url, z.object({ locations: z.array(locationSchema.extend({metadata:z.object({placeId:z.string().optional()}).optional()})).default([]), nextPageToken: z.string().optional() }));
    },
    listReviews(parent: string, pageToken?: string) {
      const url = new URL(`https://mybusiness.googleapis.com/v4/${resource(parent, /^accounts\/[A-Za-z0-9_-]+\/locations\/[A-Za-z0-9_-]+$/)}/reviews`);
      url.searchParams.set("pageSize", "50");
      url.searchParams.set("orderBy", "updateTime desc");
      if (pageToken) url.searchParams.set("pageToken", pageToken);
      return request(url, z.object({ reviews: z.array(reviewSchema).default([]), averageRating: z.number().optional(), totalReviewCount: z.number().optional(), nextPageToken: z.string().optional() }));
    },
    getReview(reviewName: string) {
      const name = resource(reviewName, /^accounts\/[A-Za-z0-9_-]+\/locations\/[A-Za-z0-9_-]+\/reviews\/[A-Za-z0-9_-]+$/);
      return request(new URL(`https://mybusiness.googleapis.com/v4/${name}`), reviewSchema);
    },
    /** Google Post ("What's new"). One attempt only: a timed-out create may still have been published. */
    createLocalPost(parent: string, post: {summary: string; callToAction?: {actionType: string; url?: string}; photoUrl?: string; topicType?: "STANDARD" | "EVENT" | "OFFER"; event?: GooglePostEvent | null}) {
      const name = resource(parent, /^accounts\/[A-Za-z0-9_-]+\/locations\/[A-Za-z0-9_-]+$/);
      const summary = post.summary.trim();
      if (!summary || summary.length > 1500) throw new Error("Post text must contain 1–1,500 characters.");
      return request(new URL(`https://mybusiness.googleapis.com/v4/${name}/localPosts`), z.object({ name: z.string(), state: z.string().optional(), searchUrl: z.string().optional() }), {
        languageCode: "en", topicType: post.event ? post.topicType ?? "STANDARD" : "STANDARD", summary,
        ...(post.event && post.topicType && post.topicType !== "STANDARD" ? localPostEvent(post.topicType, post.event) : {}),
        ...(post.callToAction && !(post.event && post.topicType === "OFFER") ? { callToAction: post.callToAction } : {}),
        ...(post.photoUrl ? { media: [{ mediaFormat: "PHOTO", sourceUrl: post.photoUrl }] } : {}),
      }, 'POST');
    },
    /** Adds a photo from a public https URL. One attempt only, like posts. */
    createMedia(parent: string, photo: {sourceUrl: string; category: string}) {
      const name = resource(parent, /^accounts\/[A-Za-z0-9_-]+\/locations\/[A-Za-z0-9_-]+$/);
      return request(new URL(`https://mybusiness.googleapis.com/v4/${name}/media`), z.object({ name: z.string(), googleUrl: z.string().optional() }), {
        mediaFormat: "PHOTO", locationAssociation: { category: photo.category }, sourceUrl: photo.sourceUrl,
      }, 'POST');
    },
    /** Sends new/updated review alerts for this Google account to a Pub/Sub topic (My Business Notifications API). */
    updateNotificationSetting(account: string, pubsubTopic: string, notificationTypes: string[]) {
      const name = resource(account, /^accounts\/[A-Za-z0-9_-]+$/);
      if (!/^projects\/[a-z][a-z0-9-]{4,28}[a-z0-9]\/topics\/[A-Za-z][A-Za-z0-9._~%+-]{2,254}$/.test(pubsubTopic)) throw new Error("Invalid Pub/Sub topic.");
      const url = new URL(`https://mybusinessnotifications.googleapis.com/v1/${name}/notificationSetting`);
      url.searchParams.set("updateMask", "pubsubTopic,notificationTypes");
      return request(url, z.object({ name: z.string(), pubsubTopic: z.string().optional(), notificationTypes: z.array(z.string()).optional() }), { name: `${name}/notificationSetting`, pubsubTopic, notificationTypes }, 'PATCH');
    },
    publishReply(reviewName: string, comment: string) {
      const trimmed = comment.trim();
      if (!trimmed || trimmed.length > 4096) throw new Error("Reply must contain 1–4096 characters.");
      const name = resource(reviewName, /^accounts\/[A-Za-z0-9_-]+\/locations\/[A-Za-z0-9_-]+\/reviews\/[A-Za-z0-9_-]+$/);
      return request(new URL(`https://mybusiness.googleapis.com/v4/${name}/reply`), replySchema, { comment: trimmed });
    },
  };
}

/** Event and Offer posts: a title and a date range (times optional), plus an offer's coupon code, terms and link. */
export type GooglePostEvent = { title: string; startsOn: string; endsOn: string; startTime?: string; endTime?: string; code?: string; terms?: string; url?: string };
export function localPostEvent(topicType: "EVENT" | "OFFER", event: GooglePostEvent) {
  const date = (day: string) => { const [year, month, d] = day.split("-").map(Number); return { year, month, day: d }; };
  const time = (value: string) => ({ hours: Number(value.slice(0, 2)), minutes: Number(value.slice(3, 5)), seconds: 0, nanos: 0 });
  const schedule = { startDate: date(event.startsOn), endDate: date(event.endsOn || event.startsOn),
    ...(event.startTime ? { startTime: time(event.startTime) } : {}), ...(event.endTime ? { endTime: time(event.endTime) } : {}) };
  return {
    event: { title: event.title.slice(0, 58), schedule },
    ...(topicType === "OFFER" ? { offer: { ...(event.code ? { couponCode: event.code } : {}), ...(event.url ? { redeemOnlineUrl: event.url } : {}), ...(event.terms ? { termsConditions: event.terms.slice(0, 5000) } : {}) } } : {}),
  };
}
