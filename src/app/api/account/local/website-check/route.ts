import {withMarketingAccess} from '@/lib/customer-marketing-access';
import {handleWebsiteCheck} from '@/lib/website-check-http';
export const GET=(request:Request)=>withMarketingAccess(request,()=>handleWebsiteCheck(request));
export const POST=(request:Request)=>withMarketingAccess(request,()=>handleWebsiteCheck(request));
