import {handleReviewNotificationPush} from '@/lib/google-business/review-notifications';
export const dynamic='force-dynamic';
// Google Cloud Pub/Sub push endpoint for Google Business Profile review alerts (secret token in the URL).
export const POST=(request:Request)=>handleReviewNotificationPush(request);
