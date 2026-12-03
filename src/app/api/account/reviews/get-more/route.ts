import {withMarketingAccess} from '@/lib/customer-marketing-access';
import {handleGetMoreReviews} from '@/lib/review-tools-http';
export const GET=(request:Request)=>withMarketingAccess(request,()=>handleGetMoreReviews(request));
export const POST=(request:Request)=>withMarketingAccess(request,()=>handleGetMoreReviews(request));
