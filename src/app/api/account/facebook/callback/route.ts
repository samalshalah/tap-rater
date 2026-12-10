import {NextResponse} from 'next/server';
import {cookies} from 'next/headers';
import {z} from 'zod';
import {requireCustomerApi} from '@/lib/customer-auth';
import {completeFacebook,facebookFlowCookie} from '@/lib/facebook-pages/connect';

/** Facebook Login returns here. Codes and tokens never go into a redirect URL or a log. */
export async function GET(request:Request){
 const origin=new URL(process.env.NEXT_PUBLIC_SITE_URL||'https://taprater.com').origin;
 const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer'};
 const jar=await cookies(),flow=jar.get(facebookFlowCookie)?.value||'';jar.delete(facebookFlowCookie);
 const [state,businessId]=flow.split('.');
 const query=new URL(request.url).searchParams;
 const auth=await requireCustomerApi();
 if(auth.response||!state||!z.string().uuid().safeParse(businessId).success)return NextResponse.redirect(`${origin}/account/local`,{status:303,headers});
 let outcome='failed';
 if(query.get('state')===state){
  if(query.has('error'))outcome='cancelled';
  else{try{const {pages}=await completeFacebook(auth.session.email,businessId,query.get('code')||'');outcome=pages?'choose':'no_pages';}catch{/* outcome stays failed */}}
 }
 return NextResponse.redirect(`${origin}/account/local?location=${businessId}&facebook=${outcome}`,{status:303,headers});
}
