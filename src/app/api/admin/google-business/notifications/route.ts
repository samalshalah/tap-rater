import {NextResponse} from 'next/server';
import {requireAdminApi} from '@/lib/admin-auth';
import {registerReviewNotifications} from '@/lib/google-business/review-notifications';
export const dynamic='force-dynamic';
// Admin: turn on instant review alerts for every connected Google account.
export async function POST(request:Request){
 const denied=await requireAdminApi();if(denied)return denied;
 if(request.headers.get('origin')!==new URL(request.url).origin)return NextResponse.json({error:'Invalid request origin.'},{status:403});
 try{return NextResponse.json(await registerReviewNotifications(),{headers:{'Cache-Control':'no-store'}});}
 catch(error){return NextResponse.json({error:error instanceof Error?error.message:'Could not turn on review alerts.'},{status:400,headers:{'Cache-Control':'no-store'}});}
}
