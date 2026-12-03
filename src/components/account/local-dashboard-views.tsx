"use client";
import {businessOptimizationEnabled} from '@/lib/business-optimization-feature';
import dynamic from 'next/dynamic';
import {WorkspaceLoading} from './workspace-ui';
import {WorkspaceDetails} from './workspace-details';
import {LocalLocationSummary} from './local-location-summary';
import {LocationPicker} from './location-picker';
import type {Location,Snapshot} from './local-dashboard-types';
import type {ListingStatus} from './local-dashboard-data';
const ProfileAgentControls=dynamic(()=>import('./review-automation-controls').then(m=>m.ProfileAgentControls),{loading:()=> <WorkspaceLoading label="Loading workspace view"/>});
const OverviewLocationInsights=dynamic(()=>import('./overview-location-insights').then(m=>m.OverviewLocationInsights),{loading:()=> <WorkspaceLoading label="Loading workspace view"/>});
const ReviewOverview=dynamic(()=>import('./review-overview').then(m=>m.ReviewOverview),{loading:()=> <WorkspaceLoading label="Loading workspace view"/>});
const DirectoryManager=dynamic(()=>import('./directory-manager').then(m=>m.DirectoryManager),{loading:()=> <WorkspaceLoading label="Loading workspace view"/>});
const LocalIssueCenter=dynamic(()=>import('./local-issue-center').then(m=>m.LocalIssueCenter),{loading:()=> <WorkspaceLoading label="Loading workspace view"/>});
const LocationHeatmap=dynamic(()=>import('./location-heatmap').then(m=>m.LocationHeatmap),{loading:()=> <WorkspaceLoading label="Loading workspace view"/>});
const GoogleProfileManager=dynamic(()=>import('./google-profile-manager').then(m=>m.GoogleProfileManager),{loading:()=> <WorkspaceLoading label="Loading workspace view"/>});
const ReviewGrowthInsights=dynamic(()=>import('./review-growth-insights').then(m=>m.ReviewGrowthInsights),{loading:()=> <WorkspaceLoading label="Loading review growth"/>});
const GetMoreReviews=dynamic(()=>import('./get-more-reviews').then(m=>m.GetMoreReviews),{loading:()=> <WorkspaceLoading label="Loading Get More Reviews"/>});
const GoogleLiveReviews=dynamic(()=>import('./google-live-reviews').then(m=>m.GoogleLiveReviews),{loading:()=> <WorkspaceLoading label="Loading workspace view"/>});


type Tab='overview'|'heatmap'|'performance'|'reviews'|'grow'|'profile'|'listings'|'notifications'|'business';
type Props={tab:Tab;data:Snapshot|null;visible:Location[];selected:Location|undefined;location:string;customer:string;accountLocations:Location[];query:string;setQuery:(value:string)=>void;listingStatus:Map<string,ListingStatus>;choose:(id:string)=>void;openTab:(tab:Tab,id?:string)=>void;refresh:()=>Promise<void>;admin:boolean;save:(body:unknown)=>Promise<any>;busy:boolean;businessIds:string[]|undefined;preview?:boolean;reviewInsights?:boolean};
export function LocalDashboardViews({tab,data,visible,selected,location,customer,accountLocations,query,setQuery,listingStatus,choose,openTab,refresh,admin,save,busy,businessIds,preview=false,reviewInsights=false}:Props){return <>
  {reviewInsights&&tab==='overview'&&selected&&<div className="mt-3"><ReviewGrowthInsights key={selected.id} businessId={selected.id}/></div>}
  {tab==='overview'&&data&&<ReviewOverview onSaved={()=>refresh()} locations={visible} onReviews={()=>openTab('reviews')} onProfile={()=>openTab('profile')} onIssues={()=>openTab('notifications')}/>}
  {(businessOptimizationEnabled||preview)&&tab==='overview'&&selected&&<div className="mt-3"><OverviewLocationInsights key={selected.id} businessId={selected.id} onProfile={()=>openTab('profile')} onHeatmap={()=>openTab('heatmap')}/></div>}
  {((tab==='overview'&&!location&&accountLocations.length>1)||tab==='performance')&&(tab==='performance'?<WorkspaceDetails label="Saved reviews & listing summary">{<LocalLocationSummary tab={tab} query={query} setQuery={setQuery} visible={visible} data={data} listingStatus={listingStatus} choose={choose} openTab={openTab}/>}</WorkspaceDetails>:<LocalLocationSummary tab={tab} query={query} setQuery={setQuery} visible={visible} data={data} listingStatus={listingStatus} choose={choose} openTab={openTab}/>)}
  {data&&(tab==='profile'||tab==='performance'||tab==='business')&&(selected&&(selected.connected||admin)?<GoogleProfileManager key={location+tab} businessId={selected.id} admin={admin} view={tab==='business'?'profile':tab} businessInformation={tab==='business'} profileControls={tab==='profile'?<ProfileAgentControls location={selected} onSaved={()=>refresh()} onReview={()=>document.getElementById('profile-improvements')?.click()}/>:undefined}/>:<LocationPicker locations={selected?accountLocations:visible} choose={choose} title={selected?`${selected.business_name} isn't connected to Google`:'Choose a location'} hint={selected?'Connect it in Locations, or pick a connected location below.':tab==='performance'?'Pick the location whose Google results you want to see.':'Pick the location whose Google profile you want to manage.'}/>)}
  {data&&tab==='heatmap'&&(selected?<LocationHeatmap key={selected.id} businessId={selected.id} admin={admin}/>:<LocationPicker locations={visible} choose={choose} title="Choose a location for its heat map" hint="Keywords and map grids are saved separately for each location."/>)}
  {tab==='listings'&&data&&<DirectoryManager key={location+customer} locations={visible} records={data?.listings||[]} scans={data?.listingScans||[]} save={save} busy={busy}/>}
  {tab==='notifications'&&data&&<LocalIssueCenter key={location||'all'} businessId={location||undefined}/>}
  {/* Customer review reads enforce ownership themselves and can run alongside the workspace read. */}
  {data&&tab==='grow'&&(selected?<GetMoreReviews key={selected.id} businessId={selected.id}/>:<LocationPicker locations={visible} choose={choose} title="Choose a location" hint="Review requests and the website widget are set up separately for each location."/>)}
  {tab==='reviews'&&(data||!admin)&&<GoogleLiveReviews key={location+customer} admin={admin} businessId={location||undefined} businessIds={businessIds} promoteActions/>}
</>;}
