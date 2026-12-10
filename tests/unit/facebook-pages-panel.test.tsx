import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,expect,it,vi} from 'vitest';
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}));
import {FacebookPagesHealthPanel} from '@/components/admin/facebook-pages-health';
import type {FacebookPagesHealth} from '@/lib/facebook-pages/admin';

const base:FacebookPagesHealth={configured:false,writesEnabled:false,appId:null,tablesReady:false,state:null,requests:null,pages:[]};

describe('Facebook Pages panel',()=>{
 it('says what to set before the Meta app is ready',()=>{
  const html=renderToStaticMarkup(createElement(FacebookPagesHealthPanel,{data:base}));
  expect(html).toContain('Facebook app settings are not set');
  expect(html).toContain('Not set up');
  expect(html).not.toContain('<table');
 });
 it('lists connected Pages with status, differences and the pause action',()=>{
  const data={...base,configured:true,appId:'1234567890',tablesReady:true,
   state:{last_run_at:'2026-12-10T15:00:00Z',last_error:null,last_error_at:null},
   requests:{errors_day:1,calls_day:12,last_failure:{at:'2026-12-10T14:50:00Z',status:400,path:'/{page}',error:'Session expired'}},
   pages:[{business_id:'b1',page_id:'555000111',page_name:'Joe Pizza',page_link:'https://facebook.com/joe',sync_enabled:true,sync_status:'ready_to_send',business_name:'Joe Pizza Austin',detail:{pending:['phone'],hoursNote:null}},
    {business_id:'b2',page_id:'555000112',page_name:'Joe 2',page_link:'',sync_enabled:true,sync_status:'reconnect',business_name:'Joe Round Rock',last_error:'Session expired',detail:null}],
  } as unknown as FacebookPagesHealth;
  const html=renderToStaticMarkup(createElement(FacebookPagesHealthPanel,{data}));
  expect(html).toContain('Ready to send (updates off)');
  expect(html).toContain('Differs: phone');
  expect(html).toContain('Reconnect Facebook');
  expect(html).toContain('1 need the client to reconnect');
  expect(html).toContain('Pause sync');
 });
});
