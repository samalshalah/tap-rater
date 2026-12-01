import {withMarketingAccess} from '@/lib/customer-marketing-access';
import {handleReviewGap} from '@/lib/review-gap-http';
export const GET=(request:Request)=>withMarketingAccess(request,()=>handleReviewGap(request));
