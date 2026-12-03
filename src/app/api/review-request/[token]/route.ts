import {NextResponse} from 'next/server';
import {getPublicSiteUrl} from '@/lib/public-site-url';
import {openReviewRequest,unsubscribeReviewRequest} from '@/lib/review-requests';

/** The "Leave a Google review" button in a review request email: notes the click, then opens Google. */
export async function GET(_request:Request,{params}:{params:Promise<{token:string}>}){
 const {token}=await params;
 let target:string|null=null;
 try{target=await openReviewRequest(token);}catch{/* Fall through to the home page. */}
 return NextResponse.redirect(target||getPublicSiteUrl(),{status:302,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
}

/** Unsubscribe: one-click from the mail app (List-Unsubscribe-Post) or the button on the unsubscribe page. */
export async function POST(request:Request,{params}:{params:Promise<{token:string}>}){
 const {token}=await params;
 let ok=false;
 try{ok=await unsubscribeReviewRequest(token);}catch{return new Response('Unavailable',{status:503});}
 if(!ok)return new Response('Not found',{status:404});
 const fromPage=(request.headers.get('content-type')||'').includes('application/x-www-form-urlencoded')&&!(await request.clone().text()).includes('List-Unsubscribe=One-Click');
 return fromPage?NextResponse.redirect(`${getPublicSiteUrl()}/review-request/${token}?stopped=1`,303):new Response('Unsubscribed',{status:200});
}
