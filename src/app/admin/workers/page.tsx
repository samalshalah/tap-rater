import {AdminShell} from '@/components/admin/admin-shell';
import {WorkerHealth} from '@/components/admin/worker-health';
import {requireAdmin} from '@/lib/admin-auth';
import {adminWorkerHealth} from '@/lib/admin-worker-health';
import {AppleBusinessHealthPanel} from '@/components/admin/apple-business-health';
import {appleBusinessHealth} from '@/lib/apple-business/admin';
import {FacebookPagesHealthPanel} from '@/components/admin/facebook-pages-health';
import {facebookPagesHealth} from '@/lib/facebook-pages/admin';

export const metadata = { title: "Workers & Health" };
export const dynamic='force-dynamic';
export default async function Page(){
 await requireAdmin();
 try {const [data,apple,facebook]=await Promise.all([adminWorkerHealth(),appleBusinessHealth(),facebookPagesHealth()]);return <AdminShell><WorkerHealth data={data}/><AppleBusinessHealthPanel data={apple}/><FacebookPagesHealthPanel data={facebook}/></AdminShell>;}
 catch{return <AdminShell><h1 className="tr-admin-title">Workers & Health</h1><p role="alert">Health data is unavailable. Refresh to retry.</p></AdminShell>;}
}
