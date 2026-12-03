import {NextResponse} from 'next/server';
import {z} from 'zod';
import {requireCustomerApi} from './customer-auth';
import {customerFeaturePreview} from './feature-preview';
import {heatmapFeatureEnabled} from './heatmap-feature';
import {competitorAlertsSnapshot} from './competitor-alerts';
import {liveDb,LiveReviewError} from './google-business/live-reviews';
const noStore={'Cache-Control':'private, no-store'};
/** Competitor alerts from the last two weekly heat map scans. Read-only, no cost; preview like the heat map. */
export async function handleCompetitorAlerts(request:Request,sql=liveDb()){
 const auth=await requireCustomerApi();if(auth.response)return auth.response;
 const actor={kind:'customer' as const,email:auth.session.email};
 if(!heatmapFeatureEnabled&&!await customerFeaturePreview(actor.email,sql))return NextResponse.json({error:'Not available yet.'},{status:404,headers:noStore});
 const id=z.string().uuid().safeParse(new URL(request.url).searchParams.get('businessId'));
 if(!id.success)return NextResponse.json({error:'Choose a location.'},{status:400,headers:noStore});
 try{return NextResponse.json(await competitorAlertsSnapshot(actor,id.data,sql),{headers:noStore});}
 catch(e){
  if(!(e instanceof LiveReviewError))console.error('Competitor alerts failed',e instanceof Error?e.message:'unknown');
  return NextResponse.json({error:e instanceof LiveReviewError?e.message:'Competitor alerts are unavailable. Try again later.'},{status:e instanceof LiveReviewError?e.status:503,headers:noStore});
 }
}
