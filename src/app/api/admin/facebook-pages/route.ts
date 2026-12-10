import {NextResponse} from 'next/server';
import {z} from 'zod';
import {requireAdminApi} from '@/lib/admin-auth';
import {setFacebookSync} from '@/lib/facebook-pages/admin';

const input=z.object({action:z.enum(['syncOn','syncOff']),businessId:z.string().uuid()}).strict();

export async function POST(request:Request){
 const denied=await requireAdminApi();if(denied)return denied;
 const origin=request.headers.get('origin');
 const expected=process.env.NODE_ENV==='development'?new URL(request.url).origin:new URL(process.env.NEXT_PUBLIC_SITE_URL||'https://taprater.com').origin;
 if(origin!==expected)return NextResponse.json({error:'Invalid request origin.'},{status:403});
 const raw=await request.text();if(raw.length>500)return NextResponse.json({error:'Request too large.'},{status:413});
 let body:unknown;try{body=JSON.parse(raw);}catch{return NextResponse.json({error:'Invalid request.'},{status:400});}
 const parsed=input.safeParse(body);if(!parsed.success)return NextResponse.json({error:'Invalid request.'},{status:400});
 try{return NextResponse.json(await setFacebookSync(parsed.data.businessId,parsed.data.action==='syncOn'));}
 catch(error){return NextResponse.json({error:error instanceof Error?error.message:'Could not update the Page.'},{status:409});}
}
