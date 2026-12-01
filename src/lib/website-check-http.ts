import {NextResponse} from 'next/server';
import {z} from 'zod';
import {requireCustomerApi} from './customer-auth';
import {customerFeaturePreview} from './feature-preview';
import {heatmapFeatureEnabled} from './heatmap-feature';
import {websiteCheck} from './website-check';
import {liveDb,LiveReviewError} from './google-business/live-reviews';
const noStore={'Cache-Control':'private, no-store'};
const check=z.object({action:z.literal('check'),businessId:z.string().uuid()}).strict();
/** Website check for the signed-in customer's location. Free; preview only, like the heat map. */
export async function handleWebsiteCheck(request:Request,sql=liveDb()){
 const auth=await requireCustomerApi();if(auth.response)return auth.response;
 const actor={kind:'customer' as const,email:auth.session.email};
 if(!heatmapFeatureEnabled&&!await customerFeaturePreview(actor.email,sql))return NextResponse.json({error:'Not available yet.'},{status:404,headers:noStore});
 try{
  if(request.method==='GET'){
   const id=z.string().uuid().safeParse(new URL(request.url).searchParams.get('businessId'));
   if(!id.success)return NextResponse.json({error:'Choose a location.'},{status:400,headers:noStore});
   return NextResponse.json({report:await websiteCheck(actor,id.data,false,sql)},{headers:noStore});
  }
  if(request.headers.get('origin')!==new URL(request.url).origin)return NextResponse.json({error:'Invalid request origin.'},{status:403,headers:noStore});
  const input=check.safeParse(await request.json().catch(()=>null));
  if(!input.success)return NextResponse.json({error:'Invalid request.'},{status:400,headers:noStore});
  return NextResponse.json({report:await websiteCheck(actor,input.data.businessId,true,sql)},{headers:noStore});
 }catch(e){
  if(!(e instanceof LiveReviewError))console.error('Website check failed',e instanceof Error?e.message:'unknown');
  return NextResponse.json({error:e instanceof LiveReviewError?e.message:'The website check is unavailable. Try again later.'},{status:e instanceof LiveReviewError?e.status:503,headers:noStore});
 }
}
