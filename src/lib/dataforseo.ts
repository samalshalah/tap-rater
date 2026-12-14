import {z} from 'zod';
import type {GridSettings,GridPoint} from './heatmap-data';

export const POINT_COST_MICROUSD=600;
// Restrict keyword syntax to ordinary searches; encoded operators can change pricing.
export function rankRequest(settings:GridSettings,point:GridPoint){
 if(!/^[\p{L}\p{N}\s'’&.,-]+$/u.test(settings.keyword))throw new Error('Use a plain search phrase without search operators.');
 return {keyword:settings.keyword,language_code:settings.language,location_coordinate:`${point.latitude},${point.longitude},15z`,depth:20,priority:1,device:'desktop',search_this_area:false,search_places:false};
}
export function scanPeriod(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const part=(key:string)=>parts.find(p=>p.type===key)!.value;
 const day=Number(part('day'));return `${part('year')}-${part('month')}-${String(day>=22?22:day>=15?15:day>=8?8:1).padStart(2,'0')}`;
}
const envelope=z.object({status_code:z.number(),tasks:z.array(z.object({id:z.string().nullable().optional(),status_code:z.number(),cost:z.number().nonnegative().optional(),data:z.object({tag:z.string().optional()}).passthrough().optional(),result:z.unknown().optional()})).nullable()});
export type RankCompetitor={placeId:string;title:string;rank:number;address:string|null;rating:number|null;reviews:number|null};
export type RankResult={state:'pending'|'complete'|'error';rank?:number|null;count?:number;code?:string;competitors?:RankCompetitor[]};
export function parseRankResult(raw:unknown,id:string,placeId:string):RankResult{
 const parsed=envelope.safeParse(raw);if(!parsed.success||parsed.data.status_code!==20000)return {state:'error',code:'invalid_response'};
 const task=parsed.data.tasks?.find(t=>t.id===id);if(!task)return {state:'error',code:'task_mismatch'};
 if([20100,40601,40602].includes(task.status_code))return {state:'pending'};
 if(task.status_code===40102)return {state:'complete',rank:null,count:0,competitors:[]};
 if(task.status_code!==20000)return {state:'error',code:`provider_${task.status_code}`};
 const results=z.array(z.object({items:z.array(z.object({type:z.string(),place_id:z.string().nullable().optional(),rank_group:z.number().int().positive().optional(),title:z.string().nullable().optional(),address:z.string().nullable().optional(),rating:z.unknown().optional()}))})).min(1).safeParse(task.result);
 if(!results.success)return {state:'error',code:'invalid_result'};
 const organic=results.data[0].items.filter(i=>i.type==='maps_search');
 const match=organic.find(i=>i.place_id===placeId);
 if(match&&(!match.rank_group||match.rank_group>100))return {state:'error',code:'invalid_rank'};
 const competitors:RankCompetitor[]=[];
 for(const item of organic){
  if(!item.place_id||!item.rank_group||item.rank_group>20||competitors.some(c=>c.placeId===item.place_id))continue;
  const rating=z.object({rating_type:z.literal('Max5'),value:z.number().min(0).max(5),votes_count:z.number().int().nonnegative().optional()}).safeParse(item.rating);
  competitors.push({placeId:item.place_id.slice(0,250),title:(item.title||'Unnamed business').slice(0,250),rank:item.rank_group,address:item.address?.slice(0,500)||null,rating:rating.success?rating.data.value:null,reviews:rating.success?rating.data.votes_count??null:null});
 }
 return {state:'complete',rank:match?.rank_group??null,count:organic.length,competitors:competitors.slice(0,20)};
}
export function providerConfigured(){return Boolean(process.env.DATAFORSEO_LOGIN&&process.env.DATAFORSEO_PASSWORD);}
/** The provider as the scan jobs use it; test fakes may leave out the balance check. */
export type RankProvider=Omit<ReturnType<typeof createRankProvider>,'balance'>&{balance?:()=>Promise<number|null>};
/** A failed provider call, with the reason saved on the points (http_401, provider_40200, …) so it can be found later. */
const providerError=(message:string,code:string)=>Object.assign(new Error(message),{code});
export function createRankProvider(fetcher:typeof fetch=fetch){
 async function request(path:string,body?:unknown){
  if(!providerConfigured())throw new Error('Ranking provider credentials are not configured.');
  const response=await fetcher.call(globalThis,`https://api.dataforseo.com/v3/serp/google/maps/${path}`,{method:body?'POST':'GET',headers:{Authorization:`Basic ${Buffer.from(`${process.env.DATAFORSEO_LOGIN}:${process.env.DATAFORSEO_PASSWORD}`).toString('base64')}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000),redirect:'manual',cache:'no-store'});
  if(!response.ok)throw providerError('Ranking provider request failed.','http_'+response.status);
  return response.json();
 }
 return {
  // Intentionally no retry: a lost POST response may still represent billable tasks.
  submit:async(points:{id:string;request:unknown}[])=>{
   const parsed=envelope.safeParse(await request('task_post',points.map(p=>({...p.request as object,tag:p.id}))));
   if(!parsed.success)throw providerError('Ranking provider did not confirm submission.','invalid_response');
   const raw=parsed.data;
   if(raw.status_code!==20000)throw providerError('Ranking provider did not confirm submission.','provider_'+raw.status_code);
   return points.map(p=>{const matches=raw.tasks?.filter(t=>t.data?.tag===p.id)||[];const t=matches.length===1?matches[0]:undefined;return {id:p.id,providerId:t?.id,code:t&&t.status_code!==20100?'provider_'+t.status_code:undefined,state:t?.status_code===20100&&t.id?'pending' as const:'uncertain' as const,cost:t?.cost===undefined?undefined:Math.ceil(t.cost*1e6)};});
  },
  /** Account balance in USD from DataForSEO's free user_data call; null when it can't be read. */
  balance:async()=>{
   if(!providerConfigured())return null;
   const response=await fetcher.call(globalThis,'https://api.dataforseo.com/v3/appendix/user_data',{method:'GET',headers:{Authorization:`Basic ${Buffer.from(`${process.env.DATAFORSEO_LOGIN}:${process.env.DATAFORSEO_PASSWORD}`).toString('base64')}`},signal:AbortSignal.timeout(10_000)});
   if(!response.ok)throw providerError('Ranking provider account check failed.','http_'+response.status);
   const raw=await response.json() as {status_code?:number;tasks?:{result?:{money?:{balance?:unknown}}[]|null}[]|null};
   const balance=raw?.tasks?.[0]?.result?.[0]?.money?.balance;
   return raw?.status_code===20000&&typeof balance==='number'&&Number.isFinite(balance)?balance:null;
  },
  collect:async(id:string,placeId:string)=>{if(!/^[a-zA-Z0-9-]{1,100}$/.test(id))throw new Error('Invalid provider task');return parseRankResult(await request(`task_get/advanced/${id}`),id,placeId);},
 };
}
