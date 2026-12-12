import {redirect} from 'next/navigation';
import {requireCustomer} from '@/lib/customer-auth';
import {customerFeaturePreview} from '@/lib/feature-preview';
import {googleProfileEnabled} from '@/lib/business-optimization-feature';
export const dynamic='force-dynamic';
export const metadata={title:'Business Information',robots:{index:false,follow:false}};
// Released to customers with googleProfileEnabled; if switched off again, only feature_preview accounts see it.
// Business details now live in Google Profile > Business info; old links and bookmarks land there.
export default async function Page({searchParams}:{searchParams:Promise<{location?:string;section?:string}>}){
 const session=await requireCustomer();
 if(!googleProfileEnabled&&!await customerFeaturePreview(session.email)){const {location}=await searchParams;redirect('/account/settings'+(location?'?location='+encodeURIComponent(location):''));}
 const {location,section}=await searchParams;
 const query=new URLSearchParams({...(location?{location}:{}),tab:'info',...(section&&['About','Contact','Hours','More'].includes(section)?{section}:{})});
 redirect('/account/profile?'+query.toString());
}
