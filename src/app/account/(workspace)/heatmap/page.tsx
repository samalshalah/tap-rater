import {redirect} from 'next/navigation';
import {MarketingGate} from '@/components/account/marketing-gate';
import {AccountShell} from '@/components/account/account-shell';
import {LocalDashboard} from '@/components/account/local-dashboard';
import {requireCustomer} from '@/lib/customer-auth';
import {customerFeaturePreview} from '@/lib/feature-preview';
import {heatmapFeatureEnabled} from '@/lib/heatmap-feature';
export const dynamic='force-dynamic';
export const metadata={title:'Heat Map',robots:{index:false,follow:false}};
// Released to customers with heatmapFeatureEnabled; if switched off again, only feature_preview accounts see it.
export default async function Page({searchParams}:{searchParams:Promise<{location?:string}>}){
 const session=await requireCustomer();
 if(!heatmapFeatureEnabled&&!await customerFeaturePreview(session.email)){const {location}=await searchParams;redirect('/account/reviews'+(location?'?location='+encodeURIComponent(location):''));}
 return <AccountShell><MarketingGate email={session.email}><LocalDashboard key="heatmap" initialTab="heatmap" preview preferenceKey={session.email.toLowerCase()}/></MarketingGate></AccountShell>;
}
