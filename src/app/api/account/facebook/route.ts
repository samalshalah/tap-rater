import {NextResponse} from 'next/server';
import {cookies} from 'next/headers';
import {z} from 'zod';
import {requireCustomerApi} from '@/lib/customer-auth';
import {businessOptimizationEnabled,optimizationPausedMessage} from '@/lib/business-optimization-feature';
import {customerFeaturePreview} from '@/lib/feature-preview';
import {beginFacebook,bindFacebookPage,disconnectFacebook,facebookErrorMessage,facebookFlowCookie,facebookStatus,FacebookConnectError,assertCustomerLocation} from '@/lib/facebook-pages/connect';

const body=z.discriminatedUnion('action',[
 z.object({action:z.literal('connect'),businessId:z.string().uuid()}).strict(),
 z.object({action:z.literal('bind'),businessId:z.string().uuid(),pageId:z.string().regex(/^\d{5,25}$/)}).strict(),
 z.object({action:z.literal('disconnect'),businessId:z.string().uuid(),confirm:z.literal(true)}).strict(),
]);
const noStore={'Cache-Control':'no-store'};

/** Same gate as Listings: paused for customers, open to accounts with feature preview. */
async function customer(){
 const auth=await requireCustomerApi();if(auth.response)return {response:auth.response};
 const email=auth.session.email.trim().toLowerCase();
 if(!businessOptimizationEnabled&&!await customerFeaturePreview(email))return {response:NextResponse.json({error:optimizationPausedMessage,code:'OPTIMIZATION_PAUSED'},{status:410})};
 return {email};
}
const failure=(e:unknown)=>NextResponse.json({error:facebookErrorMessage(e)},{status:e instanceof FacebookConnectError?e.status:503,headers:noStore});

export async function GET(request:Request){
 const who=await customer();if('response' in who)return who.response;
 const id=new URL(request.url).searchParams.get('businessId')||'';
 if(!z.string().uuid().safeParse(id).success)return NextResponse.json({error:'Choose a location.'},{status:400});
 try{return NextResponse.json(await facebookStatus(who.email,id),{headers:noStore});}catch(e){return failure(e);}
}

export async function POST(request:Request){
 const who=await customer();if('response' in who)return who.response;
 if(request.headers.get('origin')!==new URL(request.url).origin)return NextResponse.json({error:'Invalid request origin.'},{status:403});
 const raw=await request.text();if(raw.length>1000)return NextResponse.json({error:'Request too large.'},{status:413});
 let data:unknown;try{data=JSON.parse(raw);}catch{return NextResponse.json({error:'Invalid request.'},{status:400});}
 const parsed=body.safeParse(data);if(!parsed.success)return NextResponse.json({error:'Check your selection.'},{status:400});
 const v=parsed.data;
 try{
  if(v.action==='connect'){
   await assertCustomerLocation(who.email,v.businessId);
   const {state,authorizationUrl}=beginFacebook();
   (await cookies()).set(facebookFlowCookie,`${state}.${v.businessId}`,{httpOnly:true,secure:true,sameSite:'lax',path:'/',maxAge:600});
   return NextResponse.json({authorizationUrl},{headers:noStore});
  }
  if(v.action==='bind')return NextResponse.json(await bindFacebookPage(who.email,v.businessId,v.pageId),{headers:noStore});
  return NextResponse.json(await disconnectFacebook(who.email,v.businessId),{headers:noStore});
 }catch(e){return failure(e);}
}
