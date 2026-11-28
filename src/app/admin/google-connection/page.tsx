import {AdminShell} from '@/components/admin/admin-shell';
import {ClientOperations} from '@/components/admin/client-operations';
import {ReviewAlertsSetup} from '@/components/admin/review-alerts-setup';
import {requireAdmin} from '@/lib/admin-auth';
import {reviewPollMinutes} from '@/lib/google-business/review-poll';
export const dynamic='force-dynamic';
export default async function Page(){await requireAdmin();return <AdminShell><ReviewAlertsSetup topicSet={Boolean(process.env.GOOGLE_PUBSUB_TOPIC)} tokenSet={(process.env.GOOGLE_PUBSUB_PUSH_TOKEN||'').length>=24} pollMinutes={reviewPollMinutes()}/><ClientOperations view="google"/></AdminShell>;}
