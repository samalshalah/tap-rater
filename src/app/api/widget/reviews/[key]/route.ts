import {publicWidgetHtml} from '@/lib/review-widget';

const headers={'Access-Control-Allow-Origin':'*','Content-Type':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff'};
type EdgeCache={match(request:Request):Promise<Response|undefined>;put(request:Request,response:Response):Promise<void>};

/** The reviews shown on a business's own website. Public, cached at the edge for 10 minutes. */
export async function GET(request:Request,{params}:{params:Promise<{key:string}>}){
 const {key}=await params;
 const cache=(globalThis as unknown as {caches?:{default?:EdgeCache}}).caches?.default;
 const cacheKey=new Request(new URL(`/api/widget/reviews/${encodeURIComponent(key)}`,request.url).toString());
 try{const hit=await cache?.match(cacheKey);if(hit)return hit;}catch{/* Serve without the cache. */}
 let html:string|null=null;
 try{html=await publicWidgetHtml(key);}catch{return new Response('',{status:503,headers:{...headers,'Cache-Control':'no-store'}});}
 const response=new Response(html??'',{status:html?200:404,headers:{...headers,'Cache-Control':html?'public, max-age=600':'public, max-age=120'}});
 try{await cache?.put(cacheKey,response.clone());}catch{/* Not cached this time. */}
 return response;
}
