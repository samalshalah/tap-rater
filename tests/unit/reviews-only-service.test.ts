import {describe,it,expect,vi} from 'vitest';
const gate=vi.hoisted(()=>({preview:false}));
// Tests the switched-off path: if googleProfileEnabled is turned off again, customers are blocked as before.
vi.mock('@/lib/business-optimization-feature',()=>({businessOptimizationEnabled:false,googleProfileEnabled:false,optimizationPausedMessage:'Google Business optimization is paused. Google Reviews remains available.'}));
vi.mock('@/lib/customer-auth',async original=>({...await original<object>(),requireCustomerApi:async()=>({session:{email:'owner@example.com'}})}));
vi.mock('@/lib/feature-preview',()=>({customerFeaturePreview:async()=>gate.preview}));
vi.mock('@/lib/google-business/profile-management',async original=>({...await original<object>(),profileSnapshot:async()=>({profile:null}),mutateProfile:async()=>({saved:true})}));
import {businessOptimizationEnabled} from '@/lib/business-optimization-feature';
import {locationTools} from '@/lib/customer-navigation';
import {prepareProfileAgentDraft,saveProfileAgentSettings} from '@/lib/profile-ai-agent';
import {handleLocalIssues} from '@/lib/local-issue-http';
import {handleProfile} from '@/lib/google-business/profile-http';
import {accountBusinesses} from '@/lib/account-business-drafts';

describe('Google Reviews only service (Google Profile switched off)',()=>{
 it('keeps reviews navigation without optimization destinations',()=>{
  expect(businessOptimizationEnabled).toBe(false);
  expect(locationTools.map(x=>x.href)).toEqual(['/account/reviews/overview','/account/reviews','/account/reviews/get-more','/account/locations']);
 });
 it('blocks profile and issue endpoints before any work or mutation',async()=>{
  gate.preview=false;
  for(const handler of [handleProfile,handleLocalIssues])for(const method of ['GET','POST']){
   const response=await handler(new Request('https://taprater.com/api/account/local/google',{method}),'customer');
   expect(response.status).toBe(410);
   expect(await response.json()).toMatchObject({code:'OPTIMIZATION_PAUSED'});
  }
 });
 it('lets a feature_preview account read the paused profile tools but never publish',async()=>{
  gate.preview=true;
  const id='0183c8fb-0000-4000-8000-000000000000';
  const read=await handleProfile(new Request('https://taprater.com/api/account/local/google?businessId='+id),'customer');
  expect(read.status).toBe(200);
  const draft={name:'Example',address:'',phone:'',website:'',categories:'',description:'',hours:'',specialHours:''};
  const publish=await handleProfile(new Request('https://taprater.com/api/account/local/google',{method:'POST',headers:{origin:'https://taprater.com'},body:JSON.stringify({action:'publish',businessId:id,version:1,draft,confirmPublish:true})}),'customer');
  expect(publish.status).toBe(410);
  expect(await publish.json()).toMatchObject({code:'OPTIMIZATION_PAUSED'});
  gate.preview=false;
 });
 it('does not run queued profile AI or allow enabling it',async()=>{
  const sql=vi.fn(),sync=vi.fn(),generate=vi.fn();
  expect(await prepareProfileAgentDraft('existing-location',sql as never,sync,generate)).toEqual({drafted:false});
  await expect(saveProfileAgentSettings({kind:'customer',email:'owner@example.test'},{},sql as never)).rejects.toMatchObject({status:410});
  expect(sql).not.toHaveBeenCalled();expect(sync).not.toHaveBeenCalled();expect(generate).not.toHaveBeenCalled();
 });
 it('identifies retained business records removed from the reviews service',async()=>{
  const sql=vi.fn().mockResolvedValue([{id:'retained',status:'marketing_removed',business_name:'Retained stand business'},{id:'current',status:'active',business_name:'Active review business'}]);
  const records=await accountBusinesses('owner@example.test',null,sql as never);
  expect(records.map(b=>[b.id,b.marketingRemoved])).toEqual([['retained',true],['current',false]]);
 });
});
