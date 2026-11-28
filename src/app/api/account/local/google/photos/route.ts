import {withMarketingAccess} from '@/lib/customer-marketing-access';
import {handleProfilePhotos} from '@/lib/google-business/profile-photos-http';
export const dynamic='force-dynamic';
export const GET=(request:Request)=>withMarketingAccess(request,()=>handleProfilePhotos(request));
export const POST=(request:Request)=>withMarketingAccess(request,()=>handleProfilePhotos(request));
