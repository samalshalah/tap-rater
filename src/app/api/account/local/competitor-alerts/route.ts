import {withMarketingAccess} from '@/lib/customer-marketing-access';
import {handleCompetitorAlerts} from '@/lib/competitor-alerts-http';
export const GET=(request:Request)=>withMarketingAccess(request,()=>handleCompetitorAlerts(request));
