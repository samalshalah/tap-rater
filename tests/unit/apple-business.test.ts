import {beforeEach,describe,expect,it,vi} from 'vitest';
import {AppleBusinessError,appleBusinessConfig,createAppleBusinessClient,resetAppleTokenCache,type AppleLocation} from '@/lib/apple-business/client';
import {changedFields,managedFromProfile,managedHash,managedOnApple,mergeManaged,toAppleHours,toE164,toWebsite} from '@/lib/apple-business/mapping';
import {runAppleBusinessSync} from '@/lib/apple-business/sync';
import {appleBusinessHealth} from '@/lib/apple-business/admin';

const env={APPLE_BUSINESS_API_URL:'https://aie.partner-api-business.apple.com',APPLE_BUSINESS_PARTNER_ORG_ID:'900',APPLE_BUSINESS_CLIENT_ID:'cid',APPLE_BUSINESS_CLIENT_SECRET:'secret'};
const weekly='MONDAY: 09:00 – 17:00\nTUESDAY: 09:00 – 17:00\nWEDNESDAY: 09:00 – 17:00\nTHURSDAY: 09:00 – 17:00\nFRIDAY: 22:00 – 00:30 (SATURDAY)\nSATURDAY: Closed\nSUNDAY: Closed';
const apple=(over:Partial<AppleLocation['locationDetails']>={},extra:Partial<AppleLocation>={}):AppleLocation=>({id:'L1',state:'PUBLISHED',etag:'e1',locationDetails:{
 brandId:'B1',displayNames:[{name:'Joe Pizza',primary:true}],mainAddress:{structuredAddress:{fullThoroughfare:'1 Main St',locality:'Austin',administrativeArea:'TX',postCode:'78701'}},
 phoneNumbers:[{phoneNumber:'+15125550100',primary:true},{phoneNumber:'+15125550199',primary:false}],
 urls:[{url:'https://joe.example',type:'HOMEPAGE'},{url:'https://menu.example',type:'MENU'}],
 categories:['dining.restaurant'],locationStatus:{status:'OPEN'},...over},...extra});

describe('Apple config',()=>{
 it('needs every key and only accepts Apple hosts',()=>{
  expect(appleBusinessConfig(env)).toMatchObject({partnerOrgId:'900',writesEnabled:false});
  expect(appleBusinessConfig({...env,APPLE_BUSINESS_CLIENT_SECRET:''})).toBeNull();
  expect(appleBusinessConfig({...env,APPLE_BUSINESS_API_URL:'https://evil.example'})).toBeNull();
  expect(appleBusinessConfig({...env,APPLE_BUSINESS_WRITES_ENABLED:'true'})?.writesEnabled).toBe(true);
 });
});

describe('Apple mapping',()=>{
 it('formats phones, websites and hours the way Apple expects',()=>{
  expect(toE164('(512) 555-0100')).toBe('+15125550100');
  expect(toE164('1-512-555-0100')).toBe('+15125550100');
  expect(toE164('555-0100')).toBeNull();
  expect(toWebsite('joe.example')).toBe('https://joe.example/');
  expect(toWebsite('not a site')).toBeNull();
  const {hours}=toAppleHours(weekly);
  expect(hours).toHaveLength(5);
  expect(hours?.find(d=>d.day==='FRIDAY')?.times).toEqual([{startTime:'22:00',endTime:'00:30'}]);
  expect(hours?.some(d=>d.day==='SUNDAY')).toBe(false);
 });
 it('does not send hours it cannot represent safely',()=>{
  // Google lists open days only: unlisted days are closed, not missing.
  expect(toAppleHours('MONDAY: 09:00 – 17:00\nTUESDAY: 09:00 – 17:00').hours).toEqual([{day:'MONDAY',times:[{startTime:'09:00',endTime:'17:00'}]},{day:'TUESDAY',times:[{startTime:'09:00',endTime:'17:00'}]}]);
  expect(toAppleHours('SUNDAY: 00:00 – 24:00\nMONDAY: 09:00 – 17:00').reason).toMatch(/24 hours/);
  expect(toAppleHours('MONDAY: whenever').hours).toBeNull();
  expect(toAppleHours('').hours).toBeNull();
 });
 it('changes only the managed fields and keeps everything else on Apple',()=>{
  const current=apple();
  const {fields}=managedFromProfile({phone:'512-555-0111',website:'https://joe.example',hours:weekly});
  const changes=changedFields(fields,managedOnApple(current));
  expect(changes).toEqual(['phone','hours']);
  const merged=mergeManaged(current,fields,changes).locationDetails;
  expect(merged.phoneNumbers).toEqual([{phoneNumber:'+15125550111',type:'LANDLINE',primary:true},{phoneNumber:'+15125550199',primary:false}]);
  expect(merged.urls).toEqual(current.locationDetails.urls);
  expect(merged.categories).toEqual(['dining.restaurant']);
  expect(merged.mainAddress).toEqual(current.locationDetails.mainAddress);
  expect(merged.openingHoursByDay).toHaveLength(5);
 });
 it('never treats a missing Google value as a change, and fingerprints stably',()=>{
  expect(changedFields({phone:null,website:null,hours:null},managedOnApple(apple()))).toEqual([]);
  const a=managedFromProfile({phone:'5125550100',website:'joe.example/',hours:weekly}).fields;
  const b=managedFromProfile({phone:'+1 512 555 0100',website:'https://JOE.example',hours:weekly}).fields;
  expect(managedHash(a)).toBe(managedHash(b));
 });
});

type Call={url:string;init:RequestInit};
function fakeFetch(handler:(url:string,init:RequestInit)=>{status?:number;body?:unknown;headers?:Record<string,string>}){
 const calls:Call[]=[];
 const fetcher=(async(url:string,init:RequestInit)=>{calls.push({url,init});const r=handler(url,init);
  return new Response(r.status===204?null:JSON.stringify(r.body??{}),{status:r.status??200,headers:{'content-type':'application/json',...(r.headers||{})}});}) as unknown as typeof fetch;
 return {fetcher,calls};
}
const token={access_token:'tok',expires_in:3600,token_type:'Bearer'};

describe('Apple client',()=>{
 beforeEach(()=>resetAppleTokenCache());
 it('gets one token with client credentials and reuses it',async()=>{
  const {fetcher,calls}=fakeFetch(url=>url.endsWith('/oauth2/token')?{body:token}:{body:{data:[{orgDetails:{orgId:'1',state:'ACTIVE'}}],pagination:{}}});
  const client=createAppleBusinessClient(appleBusinessConfig(env)!,{fetcher});
  await client.delegatedAccess();await client.delegatedAccess();
  const tokenCalls=calls.filter(c=>c.url.endsWith('/oauth2/token'));
  expect(tokenCalls).toHaveLength(1);
  expect(JSON.parse(String(tokenCalls[0].init.body))).toEqual({client_id:'cid',client_secret:'secret',grant_type:'client_credentials',scope:'business'});
  expect(calls[1].url).toBe('https://aie.partner-api-business.apple.com/api/v1/orgs/900/delegated-access');
  expect((calls[1].init.headers as Record<string,string>).Authorization).toBe('Bearer tok');
 });
 it('follows pages, sends If-Match, and refuses writes while updates are off',async()=>{
  const {fetcher,calls}=fakeFetch((url,init)=>url.endsWith('/oauth2/token')?{body:token}
   :init.method==='PUT'?{body:{id:'L1',state:'SUBMITTED'},headers:{etag:'"e2"'}}
   :url.includes('after=x')?{body:{data:[apple({}, {id:'L2'})],pagination:{}}}
   :{body:{data:[apple()],pagination:{next:'/v1/orgs/7/locations?limit=1&after=x'}}});
  const off=createAppleBusinessClient(appleBusinessConfig(env)!,{fetcher});
  expect((await off.locations('7')).map(l=>l.id)).toEqual(['L1','L2']);
  await expect(off.updateLocation('7',apple(),'e1')).rejects.toMatchObject({code:'WRITES_OFF'});
  expect(calls.some(c=>c.init.method==='PUT')).toBe(false);
  const on=createAppleBusinessClient(appleBusinessConfig({...env,APPLE_BUSINESS_WRITES_ENABLED:'true'})!,{fetcher});
  expect(await on.updateLocation('7',apple(),'e1')).toMatchObject({etag:'e2',state:'SUBMITTED'});
  const put=calls.find(c=>c.init.method==='PUT')!;
  expect((put.init.headers as Record<string,string>)['If-Match']).toBe('"e1"');
  expect(JSON.parse(String(put.init.body))).toMatchObject({id:'L1',locationDetails:{brandId:'B1'}});
 });
 it('logs failures with Apple’s error code and rejects odd feedback links',async()=>{
  const logged:unknown[]=[];
  const {fetcher}=fakeFetch(url=>url.endsWith('/oauth2/token')?{body:token}:{status:412,body:{errors:[{code:'INCORRECT_ETAG',message:'Stale version'}]},headers:{'apple-request-id':'r1'}});
  const client=createAppleBusinessClient(appleBusinessConfig(env)!,{fetcher,log:e=>{logged.push(e);}});
  const error=await client.location('7','L1').catch(e=>e) as AppleBusinessError;
  expect(error).toMatchObject({status:412,code:'INCORRECT_ETAG',requestId:'r1'});
  expect(logged).toEqual([{method:'GET',path:'/api/v1/orgs/7/locations/L1',status:412,requestId:'r1',error:'INCORRECT_ETAG: Stale version'}]);
  await expect(client.feedback('https://evil.example/x')).rejects.toMatchObject({code:'FEEDBACK_URL'});
 });
});

/** Fake Neon: records each query; answers by the first matching rule. */
function fakeSql(rules:[RegExp,unknown[]|Error][]){
 const queries:{text:string;values:unknown[]}[]=[];
 const sql=((strings:TemplateStringsArray,...values:unknown[])=>{const text=strings.join('?');queries.push({text,values});
  const rule=rules.find(([re])=>re.test(text));if(rule?.[1] instanceof Error)return Promise.reject(rule[1]);return Promise.resolve(rule?rule[1]:[]);}) as never;
 return {sql,queries};
}
const config=(writes:boolean)=>appleBusinessConfig({...env,APPLE_BUSINESS_WRITES_ENABLED:writes?'true':''})!;
function fakeClient(writes:boolean,location:AppleLocation,update=vi.fn(async()=>({...location,state:'SUBMITTED',etag:'e2'}))){
 return {config:config(writes),delegatedAccess:vi.fn(async()=>[{orgDetails:{orgId:'7',legalName:'Joe LLC',state:'ACTIVE'},granularAccess:[{feature:'LOCATIONS'}]}]),
  locations:vi.fn(async()=>[location]),location:vi.fn(async()=>location),updateLocation:update,notifications:vi.fn(async()=>[]),feedback:vi.fn(async()=>[])} as never;
}
const linkedRow=(hash:string|null=null)=>({apple_org_id:'7',apple_location_id:'L1',state:'PUBLISHED',last_pushed_hash:hash,phone:'512-555-0111',website:'https://joe.example',hours:weekly});

describe('Apple sync',()=>{
 it('does nothing at all until Apple is configured',async()=>{
  const {sql,queries}=fakeSql([]);
  expect(await runAppleBusinessSync(sql,{})).toEqual({status:'not_configured'});
  expect(queries).toHaveLength(0);
 });
 it('reports missing tables instead of failing',async()=>{
  const {sql}=fakeSql([[/UPDATE apple_business_state/,new Error('relation "apple_business_state" does not exist')]]);
  expect(await runAppleBusinessSync(sql,{client:fakeClient(false,apple())})).toEqual({status:'tables_missing'});
 });
 it('lists the change without sending it while updates are off',async()=>{
  const {sql,queries}=fakeSql([[/FROM apple_business_locations a JOIN apple_business_orgs o/,[linkedRow()]]]);
  const client=fakeClient(false,apple());
  expect(await runAppleBusinessSync(sql,{client})).toMatchObject({status:'ok',submitted:0});
  expect((client as {updateLocation:ReturnType<typeof vi.fn>}).updateLocation).not.toHaveBeenCalled();
  expect(queries.find(q=>q.text.includes('sync_status=?'))?.values).toContain('ready_to_send');
 });
 it('sends only the changed fields with the version it read',async()=>{
  const {sql}=fakeSql([[/FROM apple_business_locations a JOIN apple_business_orgs o/,[linkedRow()]]]);
  const update=vi.fn(async()=>({...apple(),state:'SUBMITTED',etag:'e2'}));
  expect(await runAppleBusinessSync(sql,{client:fakeClient(true,apple(),update)})).toMatchObject({submitted:1});
  const [org,sent,etag]=update.mock.calls[0] as unknown as [string,AppleLocation,string];
  expect([org,etag]).toEqual(['7','e1']);
  expect(sent.locationDetails.phoneNumbers?.[0]).toMatchObject({phoneNumber:'+15125550111',primary:true});
  expect(sent.locationDetails.categories).toEqual(['dining.restaurant']);
 });
 it('leaves an edit made on Apple alone until Google changes',async()=>{
  const desired=managedFromProfile({phone:'512-555-0111',website:'https://joe.example',hours:weekly}).fields;
  const {sql,queries}=fakeSql([[/FROM apple_business_locations a JOIN apple_business_orgs o/,[linkedRow(managedHash(desired))]]]);
  const client=fakeClient(true,apple());
  await runAppleBusinessSync(sql,{client});
  expect((client as {updateLocation:ReturnType<typeof vi.fn>}).updateLocation).not.toHaveBeenCalled();
  expect(queries.find(q=>q.text.includes('sync_status=?'))?.values).toContain('changed_on_apple');
 });
 it('waits while Apple is still processing, and records a 412 as changed on Apple',async()=>{
  const waiting=fakeSql([[/FROM apple_business_locations a JOIN apple_business_orgs o/,[linkedRow()]]]);
  await runAppleBusinessSync(waiting.sql,{client:fakeClient(true,apple({}, {state:'PROCESSING'}))});
  expect(waiting.queries.find(q=>q.text.includes('sync_status=?'))?.values).toContain('waiting_on_apple');
  const stale=fakeSql([[/FROM apple_business_locations a JOIN apple_business_orgs o/,[linkedRow()]]]);
  await runAppleBusinessSync(stale.sql,{client:fakeClient(true,apple(),vi.fn(async()=>{throw new AppleBusinessError('Stale',412,'INCORRECT_ETAG');}))});
  expect(stale.queries.find(q=>q.text.includes('last_error=?,last_error_at=now()'))?.values).toContain('changed_on_apple');
  const rejected=fakeSql([[/FROM apple_business_locations a JOIN apple_business_orgs o/,[linkedRow()]]]);
  const client=fakeClient(true,apple({}, {state:'REJECTED'}));
  await runAppleBusinessSync(rejected.sql,{client});
  expect((client as {updateLocation:ReturnType<typeof vi.fn>}).updateLocation).not.toHaveBeenCalled();
  expect(rejected.queries.find(q=>q.text.includes('sync_status=?'))?.values).toContain('rejected');
 });
});

describe('Apple health',()=>{
 it('shows not set up, and never throws when the tables are missing',async()=>{
  const {sql}=fakeSql([[/./,new Error('relation "apple_business_state" does not exist')]]);
  const health=await appleBusinessHealth(sql,{});
  expect(health).toMatchObject({configured:false,tablesReady:false,locations:[]});
  expect((await appleBusinessHealth(sql,env)).environment).toBe('Test (AIE)');
 });
});
