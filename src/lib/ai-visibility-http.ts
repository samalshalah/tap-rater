import {NextResponse} from 'next/server';
import {z} from 'zod';
import {requireCustomerApi} from './customer-auth';
import {customerFeaturePreview} from './feature-preview';
import {heatmapFeatureEnabled} from './heatmap-feature';
import {aiVisibilitySnapshot,checkLocation} from './ai-visibility';
import {liveDb,LiveReviewError} from './google-business/live-reviews';
const noStore={'Cache-Control':'private, no-store'};
const check=z.object({action:z.literal('check'),businessId:z.string().uuid()}).strict();
/** AI visibility for the signed-in customer's location. Paused like the heat map: preview accounts only. */
export async function handleAiVisibility(request:Request,sql=liveDb()){
 const auth=await requireCustomerApi();if(auth.response)return auth.response;
 const actor={kind:'customer' as const,email:auth.session.email};
 if(!heatmapFeatureEnabled&&!await customerFeaturePreview(actor.email,sql))return NextResponse.json({error:'Not available yet.'},{status:404,headers:noStore});
 try{
  if(request.method==='GET'){
   const id=z.string().uuid().safeParse(new URL(request.url).searchParams.get('businessId'));
   if(!id.success)return NextResponse.json({error:'Choose a location.'},{status:400,headers:noStore});
   return NextResponse.json(await aiVisibilitySnapshot(actor,id.data,sql),{headers:noStore});
  }
  if(request.headers.get('origin')!==new URL(request.url).origin)return NextResponse.json({error:'Invalid request origin.'},{status:403,headers:noStore});
  const input=check.safeParse(await request.json().catch(()=>null));
  if(!input.success)return NextResponse.json({error:'Invalid request.'},{status:400,headers:noStore});
  await aiVisibilitySnapshot(actor,input.data.businessId,sql); // ownership check before any paid question
  return NextResponse.json(await checkLocation(sql,input.data.businessId),{headers:noStore});
 }catch(e){
  if(!(e instanceof LiveReviewError))console.error('AI visibility failed',e instanceof Error?e.message:'unknown');
  return NextResponse.json({error:e instanceof LiveReviewError?e.message:'AI visibility is unavailable. Try again later.'},{status:e instanceof LiveReviewError?e.status:503,headers:noStore});
 }
}
