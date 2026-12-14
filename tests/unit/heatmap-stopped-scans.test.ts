vi.mock('@/lib/heatmap-feature',()=>({heatmapFeatureEnabled:true}));
import {afterEach,describe,expect,it,vi} from 'vitest';
import {createRankProvider} from '@/lib/dataforseo';
import {runHeatmapMaintenance} from '@/lib/heatmap-scans';
import {scanProgress} from '@/components/account/heatmap-rank-stats';
import {workerMetrics} from '@/lib/worker-observation';

afterEach(()=>vi.unstubAllEnvs());
const creds=()=>{vi.stubEnv('DATAFORSEO_LOGIN','test');vi.stubEnv('DATAFORSEO_PASSWORD','test');};
function fakeDb(claimed:object[]){
 const calls:{text:string;values:unknown[]}[]=[];
 const sql=(strings:TemplateStringsArray,...values:unknown[])=>{const text=strings.join('?');calls.push({text,values});
  if(text.includes('FROM local_rank_provider'))return Promise.resolve([{enabled:true,halt_reason:null}]);
  if(text.includes('claim_local_rank_points'))return Promise.resolve(claimed);
  return Promise.resolve([]);};
 return {sql,calls};
}

describe('heat map scans that stop',()=>{
 it('says a scan stopped instead of counting down when nothing is moving',()=>{
  const points=[...Array(3)].map((_,i)=>({trackId:'a',index:i,state:i?'queued':'complete'}));
  const now=new Date('2026-12-14T12:00:00Z');
  // Monthly points used up: stopped at once.
  expect(scanProgress(points,'a',now,{startedAt:'2026-12-14T11:55:00Z',capped:true})).toMatchObject({stalled:true,active:false,unsent:2,done:1,total:3,minutesLeft:0});
  // Nothing sent for over two hours: stopped.
  expect(scanProgress(points,'a',now,{startedAt:'2026-12-14T05:00:00Z'})).toMatchObject({stalled:true,unsent:2});
  // A fresh scan, or one with points at the provider, is still running.
  expect(scanProgress(points,'a',now,{startedAt:'2026-12-14T11:55:00Z'})).toMatchObject({stalled:false,active:true});
  expect(scanProgress([...points,{trackId:'b',index:0,state:'pending'}],'a',now,{startedAt:'2026-12-14T05:00:00Z',capped:true})).toMatchObject({stalled:false,active:true});
 });

 it('saves the provider\'s reason when a send fails, without retrying',async()=>{
  creds();
  const fetcher=vi.fn().mockResolvedValue(new Response(JSON.stringify({status_code:40200,status_message:'Payment Required.',tasks:null})));
  await expect(createRankProvider(fetcher).submit([{id:'p',request:{}}])).rejects.toMatchObject({code:'provider_40200'});
  const http=vi.fn().mockResolvedValue(new Response('{}',{status:401}));
  await expect(createRankProvider(http).submit([{id:'p',request:{}}])).rejects.toMatchObject({code:'http_401'});
  expect(fetcher).toHaveBeenCalledTimes(1);

  const db=fakeDb([{id:'00000000-0000-4000-8000-000000000001',request:{}}]);
  const provider={submit:vi.fn().mockRejectedValue(Object.assign(new Error('x'),{code:'provider_40200'})),collect:vi.fn(),balance:vi.fn().mockResolvedValue(5)};
  await runHeatmapMaintenance(db.sql as never,provider);
  const marked=db.calls.find(c=>c.text.includes("state='uncertain',error_code=?"));
  expect(marked?.values[0]).toBe('provider_40200');
 });

 it('reserves no points while the DataForSEO balance is too low, and reports it on Workers & Health',async()=>{
  creds();
  const db=fakeDb([{id:'x',request:{}}]);
  const provider={submit:vi.fn(),collect:vi.fn(),balance:vi.fn().mockResolvedValue(0.01)};
  const result=await runHeatmapMaintenance(db.sql as never,provider);
  expect(result).toMatchObject({status:'provider_balance_low',submitted:0,balance:0.01});
  expect(db.calls.some(c=>c.text.includes('claim_local_rank_points'))).toBe(false);
  expect(provider.submit).not.toHaveBeenCalled();
  expect(workerMetrics(result)).toMatchObject({status:'provider_balance_low',balance:0.01});
 });

 it('reads the balance from the free account call',async()=>{
  creds();
  const ok=vi.fn().mockResolvedValue(new Response(JSON.stringify({status_code:20000,tasks:[{result:[{money:{balance:12.5}}]}]})));
  expect(await createRankProvider(ok).balance()).toBe(12.5);
  expect(String(ok.mock.calls[0][0])).toBe('https://api.dataforseo.com/v3/appendix/user_data');
  const bad=vi.fn().mockResolvedValue(new Response(JSON.stringify({status_code:40100,tasks:null})));
  expect(await createRankProvider(bad).balance()).toBeNull();
 });
});
