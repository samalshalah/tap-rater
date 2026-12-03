import {withMarketingAccess} from '@/lib/customer-marketing-access';
import {handleReviewWidget} from '@/lib/review-widget-http';
export const GET=(request:Request)=>withMarketingAccess(request,()=>handleReviewWidget(request));
export const POST=(request:Request)=>withMarketingAccess(request,()=>handleReviewWidget(request));
