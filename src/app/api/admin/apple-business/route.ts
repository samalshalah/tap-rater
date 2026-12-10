import {NextResponse} from 'next/server';
import {z} from 'zod';
import {requireAdminApi} from '@/lib/admin-auth';
import {updateAppleLink} from '@/lib/apple-business/admin';

const id=z.string().trim().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/);
const input=z.discriminatedUnion('action',[
 z.object({action:z.literal('link'),appleOrgId:id,appleLocationId:id,businessId:z.string().uuid()}).strict(),
 z.object({action:z.enum(['unlink','syncOn','syncOff']),appleOrgId:id,appleLocationId:id}).strict(),
]);

export async function POST(request:Request){
 const denied=await requireAdminApi();if(denied)return denied;
 const origin=request.headers.get('origin');
 const expected=process.env.NODE_ENV==='development'?new URL(request.url).origin:new URL(process.env.NEXT_PUBLIC_SITE_URL||'https://taprater.com').origin;
 if(origin!==expected)return NextResponse.json({error:'Invalid request origin.'},{status:403});
 const raw=await request.text();if(raw.length>1000)return NextResponse.json({error:'Request too large.'},{status:413});
 let body:unknown;try{body=JSON.parse(raw);}catch{return NextResponse.json({error:'Invalid request.'},{status:400});}
 const parsed=input.safeParse(body);if(!parsed.success)return NextResponse.json({error:'Invalid request.'},{status:400});
 try{return NextResponse.json(await updateAppleLink(parsed.data));}
 catch(error){return NextResponse.json({error:error instanceof Error?error.message:'Could not update the Apple location.'},{status:409});}
}
