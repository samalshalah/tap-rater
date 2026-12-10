import {beforeAll,describe,expect,it,vi} from 'vitest';
import {createFacebookClient,facebookConfig,FacebookError} from '@/lib/facebook-pages/client';
import {facebookChanges,facebookHash,facebookManagedFromProfile,facebookUpdate,toFacebookHours} from '@/lib/facebook-pages/mapping';
import {runFacebookSync} from '@/lib/facebook-pages/sync';
import {bindFacebookPage,completeFacebook,tokenContext} from '@/lib/facebook-pages/connect';
import {encryptGoogleSecret,decryptGoogleSecret} from '@/lib/google-business/token-vault';

const env={FACEBOOK_APP_ID:'1234567890',FACEBOOK_APP_SECRET:'app-secret',FACEBOOK_LOGIN_CONFIG_ID:'9876543210'};
const weekly='MONDAY: 09:00 – 12:00\nMONDAY: 13:00 – 17:00\nTUESDAY: 09:00 – 17:00\nFRIDAY: 22:00 – 02:00 (SATURDAY)\nSUNDAY: 00:00 – 24:00';
const business='11111111-1111-4111-8111-111111111111',pageId='555000111';
beforeAll(()=>{process.env.GOOGLE_BUSINESS_TOKEN_KEY='a'.repeat(64);});

describe('Facebook config',()=>{
 it('needs the app id, secret and login configuration, and uses the taprater.com callback',()=>{
  expect(facebookConfig(env)).toMatchObject({redirectUri:'https://taprater.com/api/account/facebook/callback',writesEnabled:false});
  expect(facebookConfig({...env,FACEBOOK_APP_SECRET:''})).toBeNull();
  expect(facebookConfig({...env,FACEBOOK_LOGIN_CONFIG_ID:'abc'})).toBeNull();
  expect(facebookConfig({...env,FACEBOOK_WRITES_ENABLED:'true'})?.writesEnabled).toBe(true);
 });
});

describe('Facebook mapping',()=>{
 it('writes Google hours in Facebook’s day_period_open/close format',()=>{
  expect(toFacebookHours(weekly).hours).toEqual({mon_1_open:'09:00',mon_1_close:'12:00',mon_2_open:'13:00',mon_2_close:'17:00',tue_1_open:'09:00',tue_1_close:'17:00',
   fri_1_open:'22:00',fri_1_close:'02:00',sun_1_open:'00:00',sun_1_close:'24:00'});
  expect(toFacebookHours('SUNDAY: 24 hours').hours).toEqual({sun_1_open:'00:00',sun_1_close:'24:00'});
 });
 it('leaves hours out when Facebook could not show them as Google has them',()=>{
  expect(toFacebookHours('FRIDAY: 20:00 – 07:00 (SATURDAY)').reason).toMatch(/6:00am/);
  expect(toFacebookHours('MONDAY: 08:00 – 09:00\nMONDAY: 10:00 – 11:00\nMONDAY: 12:00 – 13:00').reason).toMatch(/two opening periods/);
  expect(toFacebookHours('MONDAY: whenever').hours).toBeNull();
  expect(toFacebookHours('MONDAY: Closed').reason).toBe('Every day is closed');
  expect(toFacebookHours('').reason).toBe('No hours on the profile');
 });
 it('sends only fields that differ, and never clears a field Google has no value for',()=>{
  const {fields}=facebookManagedFromProfile({phone:'(512) 555-0100',website:'joe.example',hours:'MONDAY: 09:00 – 17:00'});
  expect(facebookChanges(fields,{phone:'+1 512-555-0100',website:'http://joe.example',hours:{mon_1_close:'17:00',mon_1_open:'09:00'}})).toEqual([]);
  const changes=facebookChanges(fields,{phone:'512 555 0199',website:'https://joe.example/',hours:{}});
  expect(changes).toEqual(['phone','hours']);
  expect(facebookUpdate(fields,changes)).toEqual({phone:'+15125550100',hours:{mon_1_open:'09:00',mon_1_close:'17:00'}});
  expect(facebookChanges({phone:null,website:null,hours:null},{phone:'x',website:'y'})).toEqual([]);
 });
});

function fakeFetch(responses:{status?:number;body:unknown}[]){
 const calls:{url:string;init:RequestInit}[]=[];
 const fetcher=vi.fn(async(url:string,init:RequestInit)=>{calls.push({url,init});const r=responses.shift()!;return new Response(JSON.stringify(r.body),{status:r.status||200});});
 return {fetcher:fetcher as unknown as typeof fetch,calls};
}

describe('Facebook client',()=>{
 it('builds the Login for Business dialog with config_id',()=>{
  const url=new URL(createFacebookClient(facebookConfig(env)!).authorizeUrl('st'));
  expect(url.origin+url.pathname).toBe('https://www.facebook.com/v27.0/dialog/oauth');
  expect(Object.fromEntries(url.searchParams)).toEqual({client_id:'1234567890',redirect_uri:'https://taprater.com/api/account/facebook/callback',state:'st',config_id:'9876543210',response_type:'code'});
 });
 it('swaps the code for a long-lived token and lists Pages with appsecret_proof',async()=>{
  const {fetcher,calls}=fakeFetch([{body:{access_token:'short'}},{body:{access_token:'long'}},{body:{data:[{id:pageId,name:'Joe Pizza',access_token:'pt',tasks:['MANAGE']}]}}]);
  const client=createFacebookClient(facebookConfig(env)!,{fetcher});
  expect(await client.pages(await client.userToken('code1'))).toHaveLength(1);
  expect(new URL(calls[1].url).searchParams.get('grant_type')).toBe('fb_exchange_token');
  expect(new URL(calls[1].url).searchParams.get('fb_exchange_token')).toBe('short');
  expect((calls[2].init.headers as Record<string,string>).Authorization).toBe('Bearer long');
  expect(new URL(calls[2].url).searchParams.get('appsecret_proof')).toMatch(/^[a-f0-9]{64}$/);
 });
 it('refuses updates while they are off, and flags revoked tokens without logging secrets',async()=>{
  const logged:unknown[]=[];
  const {fetcher}=fakeFetch([{status:400,body:{error:{message:'Session expired',code:190,fbtrace_id:'t1'}}}]);
  const client=createFacebookClient(facebookConfig(env)!,{fetcher,log:e=>{logged.push(e);}});
  await expect(client.updatePage(pageId,'pt',{phone:'+1'})).rejects.toThrow(/switched off/);
  const error=await client.page(pageId,'pt').catch(e=>e) as FacebookError;
  expect(error.tokenInvalid).toBe(true);
  expect(logged).toEqual([{method:'GET',path:'/{page}',status:400,traceId:'t1',error:'Session expired'}]);
 });
});

/** Fake Neon: records each query; answers by the first matching rule. */
function fakeSql(rules:[RegExp,unknown[]|Error][]){
 const queries:{text:string;values:unknown[]}[]=[];
 const sql=((strings:TemplateStringsArray,...values:unknown[])=>{const text=strings.join('?');queries.push({text,values});
  const rule=rules.find(([re])=>re.test(text));if(rule?.[1] instanceof Error)return Promise.reject(rule[1]);return Promise.resolve(rule?rule[1]:[]);}) as never;
 return {sql,queries};
}
const pageRow=(hash:string|null=null)=>({business_id:business,page_id:pageId,page_token:encryptGoogleSecret('pt',tokenContext(business,pageId)),last_pushed_hash:hash,phone:'512-555-0100',website:'https://joe.example',hours:'MONDAY: 09:00 – 17:00'});
const onFacebook={id:pageId,name:'Joe Pizza',phone:'512-555-0199',website:'https://joe.example',hours:{mon_1_open:'09:00',mon_1_close:'17:00'},link:'https://facebook.com/joe'};
function fakeClient(writes:boolean,page=onFacebook,update=vi.fn(async()=>({success:true}))){
 return {config:facebookConfig({...env,FACEBOOK_WRITES_ENABLED:writes?'true':''})!,page:vi.fn(async()=>page),updatePage:update} as never;
}
const statusOf=(queries:{text:string;values:unknown[]}[])=>queries.find(q=>/UPDATE facebook_pages SET page_name/.test(q.text))?.values[2];

describe('Facebook sync',()=>{
 it('does nothing until the app is configured, and reports missing tables',async()=>{
  const {sql,queries}=fakeSql([]);
  const saved={...process.env};delete process.env.FACEBOOK_APP_ID;
  expect(await runFacebookSync(sql)).toEqual({status:'not_configured'});
  process.env=saved;
  expect(queries).toHaveLength(0);
  const missing=fakeSql([[/facebook_pages_state/,new Error('relation "facebook_pages_state" does not exist')]]);
  expect(await runFacebookSync(missing.sql,{client:fakeClient(false)})).toEqual({status:'tables_missing'});
 });
 it('only lists the change while updates are off',async()=>{
  const {sql,queries}=fakeSql([[/FROM facebook_pages f/,[pageRow()]]]);
  const client=fakeClient(false);
  expect(await runFacebookSync(sql,{client})).toEqual({status:'ok',checked:1,sent:0});
  expect((client as unknown as {updatePage:ReturnType<typeof vi.fn>}).updatePage).not.toHaveBeenCalled();
  expect(statusOf(queries)).toBe('ready_to_send');
 });
 it('sends only the changed field when updates are on',async()=>{
  const update=vi.fn(async()=>({success:true}));
  const {sql,queries}=fakeSql([[/FROM facebook_pages f/,[pageRow()]]]);
  expect(await runFacebookSync(sql,{client:fakeClient(true,onFacebook,update)})).toEqual({status:'ok',checked:1,sent:1});
  expect(update).toHaveBeenCalledWith(pageId,'pt',{phone:'+15125550100'});
  expect(statusOf(queries)).toBe('in_sync');
 });
 it('leaves an edit made on Facebook alone until Google changes',async()=>{
  const {fields}=facebookManagedFromProfile({phone:'512-555-0100',website:'https://joe.example',hours:'MONDAY: 09:00 – 17:00'});
  const update=vi.fn();
  const {sql,queries}=fakeSql([[/FROM facebook_pages f/,[pageRow(facebookHash(fields))]]]);
  await runFacebookSync(sql,{client:fakeClient(true,onFacebook,update as never)});
  expect(update).not.toHaveBeenCalled();
  expect(statusOf(queries)).toBe('changed_on_facebook');
 });
 it('asks the client to reconnect when Facebook revokes the token',async()=>{
  const client={config:facebookConfig({...env,FACEBOOK_WRITES_ENABLED:'true'})!,page:vi.fn(async()=>{throw new FacebookError('Session expired',400,190);}),updatePage:vi.fn()} as never;
  const {sql,queries}=fakeSql([[/FROM facebook_pages f/,[pageRow()]]]);
  await runFacebookSync(sql,{client});
  expect(queries.find(q=>/SET sync_status=\?,last_error/.test(q.text))?.values[0]).toBe('reconnect');
 });
});

describe('Facebook connect',()=>{
 const owned:[RegExp,unknown[]]=[/FROM businesses b JOIN customers/,[{id:business}]];
 it('keeps the shared Pages encrypted until the client chooses one',async()=>{
  const {sql,queries}=fakeSql([owned]);
  const client={pages:vi.fn(async()=>[{id:pageId,name:'Joe Pizza',access_token:'pt',tasks:['MANAGE']},{id:'not-a-page',name:'x',access_token:'y'}]),userToken:vi.fn(async()=>'long')} as never;
  expect(await completeFacebook('Owner@Example.com',business,'code1',{client,sql})).toEqual({pages:1});
  const insert=queries.find(q=>/INSERT INTO facebook_page_choices/.test(q.text))!;
  expect(insert.values[3]).not.toContain('pt');
  expect(decryptGoogleSecret(String(insert.values[3]),tokenContext(business,pageId))).toBe('pt');
  expect(insert.values[4]).toBe(true);
 });
 it('needs full control of the Page, and one Page per location',async()=>{
  const viewer=fakeSql([owned,[/FROM facebook_page_choices/,[{page_id:pageId,page_name:'Joe',page_token:'x',can_manage:false}]]]);
  await expect(bindFacebookPage('o@e.com',business,pageId,viewer.sql)).rejects.toThrow(/full control/);
  const taken=fakeSql([owned,[/FROM facebook_page_choices/,[{page_id:pageId,page_name:'Joe',page_token:'x',can_manage:true}]],[/INSERT INTO facebook_pages/,Object.assign(new Error('dup'),{code:'23505'})]]);
  await expect(bindFacebookPage('o@e.com',business,pageId,taken.sql)).rejects.toThrow(/another location/);
  const ok=fakeSql([owned,[/FROM facebook_page_choices/,[{page_id:pageId,page_name:'Joe',page_token:'x',can_manage:true}]]]);
  expect(await bindFacebookPage('o@e.com',business,pageId,ok.sql)).toEqual({connected:true});
 });
 it('refuses a location the customer does not own',async()=>{
  const {sql}=fakeSql([]);
  await expect(bindFacebookPage('o@e.com',business,pageId,sql)).rejects.toThrow(/Choose a location/);
 });
});
