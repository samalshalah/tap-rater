import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,expect,it,vi} from 'vitest';
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}));
import {AppleBusinessHealthPanel} from '@/components/admin/apple-business-health';
import type {AppleBusinessHealth} from '@/lib/apple-business/admin';

const base:AppleBusinessHealth={configured:false,environment:null,writesEnabled:false,partnerOrgId:null,tablesReady:false,state:null,requests:null,orgs:[],locations:[],businesses:[]};

describe('Apple Business panel',()=>{
 it('says what to set before Apple approves Tap Rater',()=>{
  const html=renderToStaticMarkup(createElement(AppleBusinessHealthPanel,{data:base}));
  expect(html).toContain('Apple Business (Apple Maps)');
  expect(html).toContain('Apple keys are not set');
  expect(html).toContain('Not set up');
  expect(html).not.toContain('<table');
 });
 it('lists shared locations with their status, differences and actions',()=>{
  const data={...base,configured:true,environment:'Test (AIE)',tablesReady:true,
   state:{last_run_at:'2026-12-10T15:00:00Z',last_token_ok_at:'2026-12-10T15:00:00Z',last_error:null,last_error_at:null},
   requests:{errors_4xx_hour:2,errors_5xx_day:0,calls_day:40,last_failure:{at:'2026-12-10T14:50:00Z',status:412,path:'/api/v1/orgs/7/locations/L1',error:'INCORRECT_ETAG'}},
   orgs:[{apple_org_id:'7',legal_name:'Joe LLC',state:'ACTIVE'}],
   locations:[
    {apple_org_id:'7',apple_location_id:'L1',apple_name:'Joe Pizza',apple_address:'1 Main St, Austin',apple_phone:'+15125550100',state:'PUBLISHED',sync_enabled:true,sync_status:'ready_to_send',
     place_card_url:'https://maps.apple.com/place?auid=1',business_id:'b1',business_name:'Joe Pizza Austin',legal_name:'Joe LLC',feedback:{pending:['phone','hours'],hoursNote:null}},
    {apple_org_id:'7',apple_location_id:'L2',apple_name:'Joe Pizza 2',apple_address:'',apple_phone:'',state:'PUBLISHED',sync_enabled:false,sync_status:'not_linked',business_id:null,legal_name:'Joe LLC',feedback:null},
   ],
   businesses:[{id:'b2',business_name:'Joe Pizza Round Rock',phone:'512-555-0102'}],
  } as unknown as AppleBusinessHealth;
  const html=renderToStaticMarkup(createElement(AppleBusinessHealthPanel,{data}));
  expect(html).toContain('Connected');
  expect(html).toContain('Test (AIE) · updates off');
  expect(html).toContain('Apple asks for fewer than 1 an hour');
  expect(html).toContain('Ready to send (updates off)');
  expect(html).toContain('Differs: phone, hours');
  expect(html).toContain('Stop sync');
  expect(html).toContain('Joe Pizza Round Rock');
  expect(html).toContain('>Link<');
 });
});
