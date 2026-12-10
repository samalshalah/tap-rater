import {createHmac} from 'node:crypto';
import type {FacebookPageFields} from './mapping';

/**
 * Facebook Graph API client for Pages a client connected through Facebook Login for Business.
 * References: developers.facebook.com/docs/pages-api/manage-pages, /docs/graph-api/reference/page,
 * /docs/facebook-login/guides/access-tokens/get-long-lived.
 */
export const graphVersion='v27.0';
const graph=`https://graph.facebook.com/${graphVersion}`;

/** Settings come from Worker vars/secrets. Missing any of them means "not configured" and nothing calls Facebook. */
export type FacebookConfig={appId:string;appSecret:string;loginConfigId:string;redirectUri:string;writesEnabled:boolean};
export const facebookCallbackPath='/api/account/facebook/callback';

export function facebookConfig(env:Record<string,string|undefined>=process.env):FacebookConfig|null{
 const appId=(env.FACEBOOK_APP_ID||'').trim(),appSecret=(env.FACEBOOK_APP_SECRET||'').trim(),loginConfigId=(env.FACEBOOK_LOGIN_CONFIG_ID||'').trim();
 if(!/^\d{5,25}$/.test(appId)||!appSecret||!/^\d{5,25}$/.test(loginConfigId))return null;
 const site=new URL(env.NEXT_PUBLIC_SITE_URL||'https://taprater.com').origin;
 return {appId,appSecret,loginConfigId,redirectUri:site+facebookCallbackPath,writesEnabled:env.FACEBOOK_WRITES_ENABLED==='true'};
}

export class FacebookError extends Error{
 constructor(message:string,public status:number,public code=0,public traceId=''){super(message);}
 /** Facebook error 190: the token expired or the person removed Tap Rater's access. */
 get tokenInvalid(){return this.code===190;}
}
export type FacebookRequestLog={method:string;path:string;status:number;traceId:string|null;error:string|null};
export type FacebookPageChoice={id:string;name:string;access_token:string;tasks?:string[]};

export function createFacebookClient(config:FacebookConfig,options:{fetcher?:typeof fetch;log?:(entry:FacebookRequestLog)=>Promise<void>|void}={}){
 const fetcher=options.fetcher||fetch;
 const record=async(entry:FacebookRequestLog)=>{try{await options.log?.(entry);}catch{/* Logging must never stop a sync. */}};
 // Graph's appsecret_proof: proves server-side calls come from Tap Rater's app.
 const proof=(token:string)=>createHmac('sha256',config.appSecret).update(token).digest('hex');

 async function call<T>(method:'GET'|'POST',path:string,init:{token?:string;query?:Record<string,string>;body?:unknown}={}):Promise<T>{
  if(method==='POST'&&!config.writesEnabled)throw new FacebookError('Facebook updates are switched off (FACEBOOK_WRITES_ENABLED).',0,-1);
  const url=new URL(graph+path);
  for(const [k,v] of Object.entries(init.query||{}))url.searchParams.set(k,v);
  const headers:Record<string,string>={Accept:'application/json'};
  if(init.token){headers.Authorization=`Bearer ${init.token}`;url.searchParams.set('appsecret_proof',proof(init.token));}
  if(init.body!==undefined)headers['Content-Type']='application/json';
  const response=await fetcher(url.toString(),{method,headers,body:init.body===undefined?undefined:JSON.stringify(init.body)});
  const body=await response.json().catch(()=>null) as (T&{error?:{message?:string;code?:number;fbtrace_id?:string}})|null;
  const logPath=path.replace(/^\/\d+/,'/{page}');
  if(!response.ok||body?.error){
   const e=body?.error,message=(e?.message||`Facebook returned ${response.status}`).slice(0,500);
   await record({method,path:logPath,status:response.status,traceId:e?.fbtrace_id||null,error:message});
   throw new FacebookError(message,response.status,Number(e?.code)||0,e?.fbtrace_id||'');
  }
  await record({method,path:logPath,status:response.status,traceId:null,error:null});
  return body as T;
 }

 return {
  config,
  /** The Login for Business dialog. config_id carries the permissions (pages_show_list, pages_read_engagement, pages_manage_metadata). */
  authorizeUrl(state:string){
   const url=new URL(`https://www.facebook.com/${graphVersion}/dialog/oauth`);
   url.search=new URLSearchParams({client_id:config.appId,redirect_uri:config.redirectUri,state,config_id:config.loginConfigId,response_type:'code'}).toString();
   return url.toString();
  },
  /** Code -> short-lived user token -> long-lived user token (about 60 days). */
  async userToken(code:string){
   const short=await call<{access_token:string}>('GET','/oauth/access_token',{query:{client_id:config.appId,redirect_uri:config.redirectUri,client_secret:config.appSecret,code}});
   const long=await call<{access_token:string}>('GET','/oauth/access_token',{query:{grant_type:'fb_exchange_token',client_id:config.appId,client_secret:config.appSecret,fb_exchange_token:short.access_token}});
   return long.access_token;
  },
  /** Pages the person manages, each with its Page token. From a long-lived user token these don't expire. */
  async pages(userToken:string){
   const out:FacebookPageChoice[]=[];let after='';
   for(let i=0;i<5;i++){
    const page:{data?:FacebookPageChoice[];paging?:{cursors?:{after?:string};next?:string}}=await call('GET','/me/accounts',{token:userToken,query:{fields:'id,name,access_token,tasks',limit:'100',...(after?{after}:{})}});
    out.push(...(page.data||[]));
    after=page.paging?.next?String(page.paging.cursors?.after||''):'';
    if(!after)break;
   }
   return out;
  },
  page:(pageId:string,pageToken:string)=>call<FacebookPageFields>('GET',`/${pageId}`,{token:pageToken,query:{fields:'id,name,phone,website,hours,link'}}),
  /** Facebook updates only the fields sent. */
  updatePage:(pageId:string,pageToken:string,fields:Record<string,unknown>)=>call<{success?:boolean}>('POST',`/${pageId}`,{token:pageToken,body:fields}),
 };
}
export type FacebookClient=ReturnType<typeof createFacebookClient>;
