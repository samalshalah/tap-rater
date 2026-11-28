import {cookies} from 'next/headers';
import {adminCookieName,isValidAdminSession} from '@/lib/admin-auth';
import {ClientLocationDirectory} from '@/components/admin/client-location-directory';
import {ClientFailureObserver} from '@/components/account/client-failure-observer';
import {Suspense, type ReactNode } from "react";
import { AccountNavigation, AccountContext } from '@/components/account/account-navigation';

import {requireCustomer} from '@/lib/customer-auth';
import {getCustomerWorkspaceExperience} from '@/lib/customer-workspace-experience';
import {navigationForPurchases} from '@/lib/customer-navigation';
import {customerFeaturePreview} from '@/lib/feature-preview';
export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const session=await requireCustomer();
  const admin=isValidAdminSession((await cookies()).get(adminCookieName)?.value);
  const [experience,preview]=await Promise.all([getCustomerWorkspaceExperience(session.email),customerFeaturePreview(session.email)]);
  const {locations,locationsError}=experience;
  return (
    <main className="tr-account-shell tr-workspace-shell tr-client-shell tr-app-shell min-h-screen bg-soft">
      <ClientFailureObserver/><Suspense fallback={<aside className="tr-workspace-sidebar">Loading navigation…</aside>}><AccountNavigation links={navigationForPurchases({...experience,preview})} locations={locations} locationsError={locationsError}/></Suspense>
      <div className="tr-app-main"><Suspense fallback={<div className="tr-app-context"/>}><AccountContext adminDirectory={admin?<ClientLocationDirectory/>:undefined} locations={locations} enabled={experience.service} locationsError={locationsError}/></Suspense><div id="workspace-content" className="tr-workspace-content" tabIndex={-1}>{children}</div></div>
    </main>
  );
}
