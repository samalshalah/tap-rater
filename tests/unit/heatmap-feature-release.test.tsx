import {it,expect,vi,afterEach} from 'vitest';
const gate=vi.hoisted(()=>({preview:false}));
vi.mock('@/lib/feature-preview',()=>({customerFeaturePreview:async()=>gate.preview,previewNotice:''}));
import {heatmapFeatureEnabled} from '@/lib/heatmap-feature';
import {navigationForPurchases,releasedLocalTools} from '@/lib/customer-navigation';
import {runHeatmapMaintenance} from '@/lib/heatmap-scans';
import {mutateScanApproval} from '@/lib/heatmap-approval';
afterEach(()=>vi.unstubAllEnvs());
it('lists the Heat Map for every Google Reviews customer while Listings stays preview-only',()=>{
 expect(heatmapFeatureEnabled).toBe(true);
 expect(releasedLocalTools).toContain('/account/heatmap');
 const links=navigationForPurchases({service:true,preview:false}).map(l=>l.href);
 expect(links).toContain('/account/heatmap');expect(links).not.toContain('/account/local');
 expect(navigationForPurchases({service:false,preview:false}).map(l=>l.href)).not.toContain('/account/heatmap');
});
it('looks for due scheduled scans once released',async()=>{
 vi.stubEnv('DATAFORSEO_LOGIN','fixture');vi.stubEnv('DATAFORSEO_PASSWORD','fixture');
 const sql=vi.fn().mockResolvedValueOnce([{enabled:true}]).mockResolvedValue([]),provider={submit:vi.fn(),collect:vi.fn()};
 await runHeatmapMaintenance(sql as never,provider);
 const schedule=sql.mock.calls.find(c=>c[0].join('?').includes('FROM local_rank_schedules s'));
 expect(schedule?.slice(1)).toContain(true);
 expect(provider.submit).not.toHaveBeenCalled();
});
it('still collects an already paid task without submitting another scan',async()=>{
 vi.stubEnv('DATAFORSEO_LOGIN','fixture');vi.stubEnv('DATAFORSEO_PASSWORD','fixture');
 const sql=vi.fn().mockResolvedValueOnce([{enabled:true}]).mockResolvedValueOnce([]).mockResolvedValueOnce([{id:'p',provider_id:'task',anchor:{placeId:'place'}}]).mockResolvedValue([]);
 const provider={submit:vi.fn(),collect:vi.fn().mockResolvedValue({state:'complete',rank:3})};
 expect(await runHeatmapMaintenance(sql as never,provider)).toMatchObject({submitted:0,collected:1});
 expect(provider.collect).toHaveBeenCalledWith('task','place');expect(provider.submit).not.toHaveBeenCalled();
});
it('no longer blocks scan approval for customers without preview',async()=>{
 gate.preview=false;
 const sql=vi.fn().mockResolvedValue([]);
 await mutateScanApproval({kind:'customer',email:'test@example.com'},{action:'approve',businessId:'location',quoteId:'quote'},sql as never).catch((e:{status?:number})=>expect(e.status).not.toBe(423));
 expect(sql).toHaveBeenCalled();
});
