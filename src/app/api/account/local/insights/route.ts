import {withMarketingAccess} from '@/lib/customer-marketing-access';
import {handleReviewInsights} from '@/lib/review-insights-http';
export const dynamic='force-dynamic';
export const GET=(request:Request)=>withMarketingAccess(request,()=>handleReviewInsights(request));
