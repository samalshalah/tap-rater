import {timingSafeEqual} from 'node:crypto';
import {deliverReviewEmails,enqueueReviewReports} from '@/lib/review-email-delivery';
import {runReviewRequestWorker} from '@/lib/review-requests';
export async function POST(request:Request){
 const expected=process.env.ADMIN_SESSION_SECRET,received=request.headers.get('x-internal-secret');
 if(!expected||!received||Buffer.byteLength(expected)!==Buffer.byteLength(received)||!timingSafeEqual(Buffer.from(expected),Buffer.from(received)))return new Response(null,{status:401});
 await enqueueReviewReports();
 const result=await deliverReviewEmails();
 // Customers' review request emails run on their own; a failure there never holds up owner alerts.
 let requests:Awaited<ReturnType<typeof runReviewRequestWorker>>|{error:true};
 try{requests=await runReviewRequestWorker();}catch{console.warn('Review request emails unavailable');requests={error:true};}
 return Response.json({...result,requests},{status:result.failed?503:200});
}
