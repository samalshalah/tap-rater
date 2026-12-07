import {googleProfileEnabled} from './business-optimization-feature';
import {heatmapFeatureEnabled} from './heatmap-feature';

export const reviewPerformancePath = '/account/reviews/overview';
export const reviewWidgetPath = '/account/reviews/widget';

export const customerNavigation = [
  {href:'/account',label:'Overview'},
  {href:reviewPerformancePath,label:'Performance'},
  {href:'/account/reviews',label:'Reviews'},
  {href:'/account/locations',label:'Locations'},
  {href:'/account/stands',label:'My Stands'},
  {href:'/account/multilink',label:'Multi-Link'},
  {href:'/account/orders',label:'Orders'},
  {href:'/account/settings',label:'Account Settings'},
];

export function isNavigationActive(pathname: string, href: string) {
  if(href==='/account/reviews'&&(pathname===reviewPerformancePath||pathname===reviewWidgetPath))return false;
  if(href==='/account/stands'&&pathname==='/account/stands/overview')return false;
  return pathname === href || (href.startsWith("/account/") && pathname.startsWith(`${href}/`));
}

/** The Google Profile group in sidebar order. Listings is paused (and Heat Map while heatmapFeatureEnabled is off): listed only for accounts with feature_preview. */
export const previewNavigation=[
  {href:'/account/profile',label:'Google Profile'},
  {href:'/account/business',label:'Business Info'},
  {href:reviewWidgetPath,label:'Website Widget'},
  {href:'/account/heatmap',label:'Heat Map'},
  {href:'/account/local',label:'Listings'},
  {href:'/account/reports',label:'Reports'},
  {href:'/account/notifications',label:'Issues & Approvals'},
];
/** Every Google Reviews customer sees these: the Website Widget always, the Google Profile tools and Business Info while googleProfileEnabled, and the Heat Map while heatmapFeatureEnabled. */
export const releasedLocalTools=[reviewWidgetPath,...(googleProfileEnabled?['/account/profile','/account/business','/account/reports','/account/notifications']:[]),...(heatmapFeatureEnabled?['/account/heatmap']:[])];

export function navigationForPurchases({service=false,stands=false,multilink=false,preview=false}:{service?:boolean;stands?:boolean;multilink?:boolean;preview?:boolean}){
 const local=service?previewNavigation.filter(link=>preview||releasedLocalTools.includes(link.href)):[];
 return [...customerNavigation,...local].filter(link=>{
  if(link.href==='/account/stands'||link.href==='/account/orders')return stands;
  if(link.href==='/account/multilink')return multilink;
  return !isLocationTool(link.href)||service;
 });
}

export function groupCustomerNavigation(links:typeof customerNavigation){
 const group=(href:string)=>href==='/account'?'overview':previewNavigation.some(p=>p.href===href)?'local':isLocationTool(href)?'reviews':(href==='/account/stands'||href==='/account/orders')?'stands':href==='/account/multilink'?'multilink':'account';
 return ([['overview','Overview'],['reviews','Google Reviews'],['local','Google Profile'],['stands','Stands'],['multilink','Multi-Link'],['account','Account']] as const).map(([id,label])=>({id,label,links:links.filter(link=>group(link.href)===id)})).filter(section=>section.links.length);
}

export const locationTools=customerNavigation.filter(link=>[reviewPerformancePath,'/account/reviews',reviewWidgetPath,'/account/locations'].includes(link.href));
/** Location-scoped links: the Google Reviews tools, plus preview tools for feature_preview accounts. */
export function isLocationTool(href:string){return locationTools.some(tool=>tool.href===href)||previewNavigation.some(tool=>tool.href===href);}
export function locationToolHref(href:string,id:string){return `${href}?location=${encodeURIComponent(id)}`;}
export function activeLocationId(requested:string|null,locations:{id:string}[]){return locations.some(l=>l.id===requested)?requested!:'';}
