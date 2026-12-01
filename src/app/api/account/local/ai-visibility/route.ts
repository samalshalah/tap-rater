import {withMarketingAccess} from '@/lib/customer-marketing-access';
import {handleAiVisibility} from '@/lib/ai-visibility-http';
export const GET=(request:Request)=>withMarketingAccess(request,()=>handleAiVisibility(request));
export const POST=(request:Request)=>withMarketingAccess(request,()=>handleAiVisibility(request));
