import {AdminShell} from '@/components/admin/admin-shell';
import {ClientOperations} from '@/components/admin/client-operations';
import {ReviewAlertsSetup} from '@/components/admin/review-alerts-setup';
import {requireAdmin} from '@/lib/admin-auth';
import {reviewPollMinutes} from '@/lib/google-business/review-poll';

export const metadata = { title: "Google Connection" };
export const dynamic='force-dynamic';
export default async function Page(){await requireAdmin();const signed=Boolean(process.env.GOOGLE_PUBSUB_PUSH_SERVICE_ACCOUNT),token=(process.env.GOOGLE_PUBSUB_PUSH_TOKEN||'').length>=24;return <AdminShell><ReviewAlertsSetup topicSet={Boolean(process.env.GOOGLE_PUBSUB_TOPIC)} tokenSet={signed||token} pollMinutes={reviewPollMinutes()}/><ClientOperations view="google"/></AdminShell>;}
