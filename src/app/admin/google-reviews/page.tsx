import {redirect} from 'next/navigation';
import {requireAdmin} from '@/lib/admin-auth';

export const metadata = { title: "Google Reviews" };
export default async function Page(){await requireAdmin();redirect('/admin/google-connection');}
