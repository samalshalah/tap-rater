/**
 * Apple Business (Apple Maps) Partner API client. Reference: https://business.apple.com/docs/api/v1/introduction
 * Auth is a service account (client_credentials); delegated clients are addressed by their orgId.
 */

/** Settings come from Worker vars/secrets. Missing any of them means "not configured" and nothing calls Apple. */
export type AppleBusinessConfig = {apiUrl:string;partnerOrgId:string;clientId:string;clientSecret:string;writesEnabled:boolean};

export const appleEnvironments: Record<string,string> = {
 'https://aie.partner-api-business.apple.com':'Test (AIE)',
 'https://dqe.partner-api-business.apple.com':'Data check (DQE)',
 'https://api-business.apple.com':'Production',
};

export function appleBusinessConfig(env:Record<string,string|undefined>=process.env):AppleBusinessConfig|null {
 const apiUrl=(env.APPLE_BUSINESS_API_URL||'').trim().replace(/\/+$/,'');
 const partnerOrgId=(env.APPLE_BUSINESS_PARTNER_ORG_ID||'').trim();
 const clientId=(env.APPLE_BUSINESS_CLIENT_ID||'').trim();
 const clientSecret=(env.APPLE_BUSINESS_CLIENT_SECRET||'').trim();
 if(!apiUrl||!partnerOrgId||!clientId||!clientSecret)return null;
 // Only Apple's own hosts: a typo must not send the client secret anywhere else.
 if(!Object.hasOwn(appleEnvironments,apiUrl))return null;
 return {apiUrl,partnerOrgId,clientId,clientSecret,writesEnabled:env.APPLE_BUSINESS_WRITES_ENABLED==='true'};
}

export class AppleBusinessError extends Error {
 constructor(message:string,public status:number,public code='',public requestId=''){super(message);}
}

export type AppleRequestLog = {method:string;path:string;status:number;requestId:string|null;error:string|null};

export type AppleLocation = {
 id:string;orgId?:string;state?:string;etag?:string;placeCardUrl?:string;
 locationDetails:Record<string,unknown>&{brandId?:string;displayNames?:{name:string;primary?:boolean}[];
  mainAddress?:{structuredAddress?:Record<string,string>};phoneNumbers?:{phoneNumber:string;primary?:boolean}[]};
};
export type AppleDelegation = {orgDetails:{orgId:string;legalName?:string;state?:string};granularAccess?:{feature:string}[]};
export type AppleNotification = {id:string;createdDate:string;type:string;feedbackUrl?:string;
 resourceDetails:{resourceType:string;resourceId:string;etag?:string;state?:string;brandId?:string}};

type Page<T> = {data?:T[];pagination?:{next?:string}};

let cachedToken:{key:string;token:string;expiresAt:number}|null=null;
/** Test helper: forget the cached token. */
export function resetAppleTokenCache(){cachedToken=null;}

const errorText=(body:unknown)=>{
 if(!body||typeof body!=='object')return '';
 const b=body as Record<string,unknown>;
 const reports=Array.isArray(b.validationReports)?b.validationReports as Record<string,unknown>[]:Array.isArray(b.errors)?b.errors as Record<string,unknown>[]:[];
 const first=reports[0];
 return String(first?.code||b.code||b.error||'')+(first?.message||b.message||b.error_description?`: ${String(first?.message||b.message||b.error_description)}`:'');
};

export function createAppleBusinessClient(config:AppleBusinessConfig,options:{fetcher?:typeof fetch;log?:(entry:AppleRequestLog)=>Promise<void>|void;now?:()=>number}={}){
 const fetcher=options.fetcher||fetch,now=options.now||Date.now;
 const record=async(entry:AppleRequestLog)=>{try{await options.log?.(entry);}catch{/* Logging must never stop a sync. */}};

 async function token(){
  const key=config.apiUrl+'|'+config.clientId;
  // Apple: reuse tokens until they expire; never request one per call.
  if(cachedToken&&cachedToken.key===key&&cachedToken.expiresAt>now()+60_000)return cachedToken.token;
  const response=await fetcher(`${config.apiUrl}/api/v1/oauth2/token`,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},
   body:JSON.stringify({client_id:config.clientId,client_secret:config.clientSecret,grant_type:'client_credentials',scope:'business'})});
  const body=await response.json().catch(()=>null) as {access_token?:string;expires_in?:number}|null;
  const requestId=response.headers.get('apple-request-id');
  if(!response.ok||!body?.access_token){
   const message=errorText(body)||`Token request failed (${response.status})`;
   await record({method:'POST',path:'/api/v1/oauth2/token',status:response.status,requestId,error:message});
   throw new AppleBusinessError(message,response.status,'TOKEN');
  }
  cachedToken={key,token:body.access_token,expiresAt:now()+Math.max(60,Number(body.expires_in)||3600)*1000};
  return cachedToken.token;
 }

 async function call<T>(method:'GET'|'PUT',path:string,init:{body?:unknown;ifMatch?:string}={}):Promise<{body:T;etag:string;status:number}>{
  if(method!=='GET'&&!config.writesEnabled)throw new AppleBusinessError('Apple updates are switched off (APPLE_BUSINESS_WRITES_ENABLED).',0,'WRITES_OFF');
  const headers:Record<string,string>={Authorization:`Bearer ${await token()}`,Accept:'application/json'};
  if(init.body!==undefined)headers['Content-Type']='application/json';
  if(init.ifMatch)headers['If-Match']=init.ifMatch.startsWith('"')?init.ifMatch:`"${init.ifMatch}"`;
  const response=await fetcher(config.apiUrl+path,{method,headers,body:init.body===undefined?undefined:JSON.stringify(init.body)});
  const requestId=response.headers.get('apple-request-id');
  const body=response.status===204?null:await response.json().catch(()=>null);
  if(response.status===401)cachedToken=null;
  const pathOnly=path.split('?')[0];
  if(!response.ok){
   const message=errorText(body)||`Apple returned ${response.status}`;
   await record({method,path:pathOnly,status:response.status,requestId,error:message.slice(0,500)});
   throw new AppleBusinessError(message,response.status,errorText(body).split(':')[0],requestId||'');
  }
  await record({method,path:pathOnly,status:response.status,requestId,error:null});
  return {body:body as T,etag:(response.headers.get('etag')||'').replace(/^W\//,'').replace(/"/g,''),status:response.status};
 }

 async function all<T>(first:string,limit=20):Promise<T[]>{
  const out:T[]=[];let path:string|undefined=first;
  for(let page=0;path&&page<limit;page++){
   const {body}:{body:Page<T>|null}=await call<Page<T>>('GET',path);
   out.push(...(body?.data||[]));
   const next:string|undefined=body?.pagination?.next;
   // Apple returns "next" with or without the /api prefix.
   path=next?(next.startsWith('/api/')?next:'/api'+next):undefined;
  }
  return out;
 }

 const org=(id:string)=>encodeURIComponent(id);
 return {
  config,
  /** Owner organizations that shared access with Tap Rater, and what they shared. */
  delegatedAccess:()=>all<AppleDelegation>(`/api/v1/orgs/${org(config.partnerOrgId)}/delegated-access`),
  /** All locations a client organization shared with Tap Rater. */
  locations:(orgId:string)=>all<AppleLocation>(`/api/v1/orgs/${org(orgId)}/locations`),
  async location(orgId:string,locationId:string){
   const {body,etag}=await call<AppleLocation>('GET',`/api/v1/orgs/${org(orgId)}/locations/${org(locationId)}`);
   return {...body,etag:etag||String(body.etag||'')};
  },
  /** Apple replaces the whole location: pass the full current details, changed fields included. */
  async updateLocation(orgId:string,location:AppleLocation,etag:string){
   const {body,etag:next}=await call<AppleLocation>('PUT',`/api/v1/orgs/${org(orgId)}/locations/${org(location.id)}`,{body:{id:location.id,locationDetails:location.locationDetails},ifMatch:etag});
   return {...body,etag:next||String(body?.etag||'')};
  },
  /** Location notifications for a client org since a time (Apple keeps 7 days by default). */
  notifications:(orgId:string,since:Date)=>all<AppleNotification>(`/api/v1/orgs/${org(orgId)}/notifications?ql=${encodeURIComponent(`createdDate=ge=${since.toISOString().replace(/\.\d{3}Z$/,'Z')};resourceType==LOCATION`)}`,5),
  /** Feedback details behind a notification's feedbackUrl. */
  async feedback(feedbackUrl:string){
   const path=feedbackUrl.startsWith('/api/')?feedbackUrl:'/api'+(feedbackUrl.startsWith('/')?feedbackUrl:'/'+feedbackUrl);
   if(!/^\/api\/v\d+\/orgs\/[^/]+\/feedback\?/.test(path))throw new AppleBusinessError('Unexpected feedback link from Apple.',0,'FEEDBACK_URL');
   return (await call<Page<Record<string,unknown>>>('GET',path)).body?.data||[];
  },
 };
}
export type AppleBusinessClient = ReturnType<typeof createAppleBusinessClient>;
