import {redirect} from 'next/navigation';
import {requireAdmin} from '@/lib/admin-auth';

export const metadata = { title: "Review Workspaces" };
export default async function Page(){await requireAdmin();redirect('/admin/ai-agent');}
