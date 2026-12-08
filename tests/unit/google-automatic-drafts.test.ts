import {describe,it,expect,vi,afterEach} from 'vitest';
import {prepareAutomaticDraft,runLiveReviewMaintenance} from '@/lib/google-business/live-reviews';
import {MAX_POSITIVE_DRAFT_RETRIES} from '@/lib/google-business/live-review-automation';
const id='9fb3ee3b-0920-4db5-a03d-7245987a8751';
const link={business_id:id,customer_id:id,owner:'customer:client@example.com',google_subject:'s',business_name:'Example',parent:'accounts/a/locations/l',enabled:true,ai_consent:true,auto_style:'friendly',settings_version:1};
const review={id,version:1,data:{reviewId:'r',starRating:'ONE',comment:'Disappointing visit'}};
const suggestions={friendly:'Thank you for sharing your feedback.',professional:'Thank you for your feedback.',personal:'We appreciate your feedback.',short:'Thank you for letting us know.'};
const rows=(...r:unknown[])=>{const q=vi.fn().mockResolvedValue([]);r.forEach(v=>q.mockResolvedValueOnce(v));return q as any;};
afterEach(()=>vi.unstubAllEnvs());
describe('automatic draft processing',()=>{
 it('requires per-location AI permission',async()=>{const generate=vi.fn();expect(await prepareAutomaticDraft(id,rows([{...link,ai_consent:false}]),generate)).toEqual({drafted:false});expect(generate).not.toHaveBeenCalled();});
 it('processes negative reviews but saves only unapproved drafts',async()=>{const sql=rows([link],[review],[{id}],[{allowed:true}],[{id}],[]);const generate=vi.fn().mockResolvedValue(suggestions);expect(await prepareAutomaticDraft(id,sql,generate)).toEqual({drafted:true});expect(generate).toHaveBeenCalledWith('Example',1,'Disappointing visit','friendly',undefined,{businessId:id,customerId:id,service:'review_automatic'},undefined);const query=sql.mock.calls[4][0].join('?');expect(query).toContain('approved_version=NULL');expect(query).toContain("r.draft=''");expect(query).toContain('r.version=');expect(query).toContain('b.customer_id=l.customer_id');expect(query).toContain('g.google_subject=l.google_subject');});
 it('records a quiet draft check without calling AI or clearing retry errors',async()=>{const generate=vi.fn(),sql=rows([link],[],[]);expect(await prepareAutomaticDraft(id,sql,generate)).toEqual({drafted:false});expect(generate).not.toHaveBeenCalled();const query=sql.mock.calls[2][0].join('?');expect(query).toContain('draft_checked_at=now()');expect(query).toContain('settings_version=');expect(query).not.toContain('draft_error=NULL');expect(sql.mock.calls[2]).toContain(id);});
 it.each([true,false])('clears a drafting warning only when work_waiting is false (%s)',async waiting=>{
  const draft_error='Automatic drafting could not finish. Tap Rater will retry.';
  const sql=rows([{...link,draft_error}],[{id:null,work_waiting:waiting}],[{business_id:id}],[]);
  const generate=vi.fn();
  expect(await prepareAutomaticDraft(id,sql,generate)).toEqual({drafted:false});
  expect(generate).not.toHaveBeenCalled();
  const queries=sql.mock.calls.map((call:any)=>call[0].join('?'));
  expect(queries.some((query:string)=>query.includes('draft_error=NULL'))).toBe(!waiting);
  expect(queries.some((query:string)=>query.includes('SET resolved_at=now()'))).toBe(!waiting);
 });
 it('does not overwrite a human edit or approval made during generation',async()=>{expect(await prepareAutomaticDraft(id,rows([link],[review],[{id}],[{allowed:true}],[],[]),vi.fn().mockResolvedValue(suggestions))).toEqual({drafted:false});});
 it('records a retryable failure without saving or publishing',async()=>{const sql=rows([link],[review],[{id}],[{allowed:true}],[]);expect(await prepareAutomaticDraft(id,sql,vi.fn().mockRejectedValue(new Error('provider unavailable')))).toEqual({drafted:false});const queries=sql.mock.calls.map((call:any)=>call[0].join('?'));expect(queries.some((query:string)=>query.includes('INSERT INTO review_worker_alerts'))).toBe(true);expect(queries.some((query:string)=>query.includes('draft_error='))).toBe(true);});
 it('never publishes from scheduled work even when the publishing flag is true',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');
  const sql=vi.fn(async(strings:TemplateStringsArray)=>{const q=strings.join('?');if(q.includes('UPDATE google_review_worker_lease')&&q.includes('RETURNING'))return [{id:1}];if(q.includes('RETURNING l.business_id,l.profile_ai_enabled'))return [{business_id:id}];if(q.includes("SET draft_due_at=now()+interval '1 minute'"))return [{business_id:id}];if(q.includes('SELECT l.*'))return [link];if(q.includes('SET sync_lock='))return [{business_id:id}];if(q.includes('SET auto_attempt_at='))return [review];if(q.includes('reserve_marketing_units'))return [{allowed:true}];if(q.includes('reserve_review_ai_hour'))return [{business_id:id}];if(q.includes('draft_generated_at=now()'))return [{id}];return [];});
  const publishReply=vi.fn();const client={listReviews:vi.fn().mockResolvedValue({reviews:[]}),publishReply};
  expect(await runLiveReviewMaintenance(sql as any,async()=>client as any,vi.fn().mockResolvedValue(suggestions))).toEqual({synced:1,drafted:1,published:0,reconciled:0,requeued:0});expect(publishReply).not.toHaveBeenCalled();
 });
});

describe('opt-in positive review autopilot',()=>{
 it('saves a starter draft and excludes it from automatic posting',async()=>{
  const auto={...link,auto_enabled:true,auto_four:true,auto_five:true};
  const sql=rows([auto],[{...review,data:{...review.data,starRating:'FIVE'}}],[{id}],[{allowed:true}],[{id}],[]);
  const publish=vi.fn();
  const fallback={text:'Thank you for the five stars.',reason:'quality_check' as const};
  expect(await prepareAutomaticDraft(id,sql,async()=>fallback,publish)).toEqual({drafted:true});
  const save=sql.mock.calls.find((call:any)=>call[0].join('?').includes('SET draft='));
  expect(save).toContain(fallback.text);
  expect(save[0].join('?')).toContain('auto_schedule_cancelled=?');
  expect(save[2]).toBe(true);
  expect(sql.mock.calls.some((call:any)=>call[0].join('?').includes('SET scheduled_at='))).toBe(false);
  expect(publish).not.toHaveBeenCalled();
 });
 it.each(['FOUR','FIVE'])('schedules a new selected %s review without publishing during generation',async starRating=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');
  const auto={...link,auto_enabled:true,auto_four:true,auto_five:true,consent_at:'2026-10-20T00:00:00Z'};
  const publish=vi.fn().mockResolvedValue({published:true});
  const sql=rows([auto],[{...review,data:{...review.data,starRating,createTime:'2026-10-21T00:00:00Z'}}],[{id}],[{allowed:true}],[{id}],[]);
  expect(await prepareAutomaticDraft(id,sql,vi.fn().mockResolvedValue(suggestions),publish)).toEqual({drafted:true});expect(publish).not.toHaveBeenCalled();
 });
 it.each(['ONE','TWO','THREE'])('leaves %s as a draft even with autopilot on',async starRating=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const publish=vi.fn();
  const sql=rows([{...link,auto_enabled:true,auto_four:true,auto_five:true,consent_at:'2026-10-20T00:00:00Z'}],[{...review,data:{...review.data,starRating,createTime:'2026-10-21T00:00:00Z'}}],[{id}],[{allowed:true}],[{id}],[]);
  expect(await prepareAutomaticDraft(id,sql,vi.fn().mockResolvedValue(suggestions),publish)).toEqual({drafted:true});expect(publish).not.toHaveBeenCalled();
 });
 it('does not publish a historical positive review',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const publish=vi.fn();
  const sql=rows([{...link,auto_enabled:true,auto_five:true,consent_at:'2026-10-22T00:00:00Z'}],[{...review,data:{...review.data,starRating:'FIVE',createTime:'2026-10-21T00:00:00Z'}}],[{id}],[{allowed:true}],[{id}],[]);
  await prepareAutomaticDraft(id,sql,vi.fn().mockResolvedValue(suggestions),publish);expect(publish).not.toHaveBeenCalled();
 });
});

describe('expected AI allowance pauses',()=>{
 it.each(['hourly','monthly'] as const)('defers %s allowance waits without generating, publishing, or counting a worker failure',async reason=>{
  const sql=reason==='hourly'?rows([link],[review],[]):rows([link],[review],[{id}],[{allowed:false}]);
  const generate=vi.fn(),publish=vi.fn();
  expect(await prepareAutomaticDraft(id,sql,generate,publish)).toEqual({drafted:false,deferred:reason});
  expect(generate).not.toHaveBeenCalled();expect(publish).not.toHaveBeenCalled();
  const queries=sql.mock.calls.map((c:any)=>c[0].join('?'));
  expect(queries.some((q:string)=>q.includes('INSERT INTO review_worker_alerts'))).toBe(false);
  expect(queries.some((q:string)=>q.includes('SET draft='))).toBe(false);
  expect(queries.some((q:string)=>q.includes('DELETE FROM'))).toBe(false);
  const wait=sql.mock.calls.find((c:any)=>c[0].join('?').includes('draft_due_at=CASE'));
  expect(wait).toContain(reason==='monthly');
  expect(wait[0].join('?')).toContain("interval '1 month'");
  expect(wait[0].join('?')).toContain("interval '1 hour'");
  expect(wait).toContain(reason==='monthly'?'Monthly AI allowance exhausted. Drafts wait until the monthly allowance resets or access is updated.':'Draft generation is queued until the hourly AI limit or cooldown resets.');
 });
});

describe('4–5★ reviews with no usable AI reply',()=>{
 const auto={...link,auto_enabled:true,auto_four:true,auto_five:true};
 const empty={text:'',reason:'invalid_output' as const};
 it.each(['FOUR','FIVE'])('retries a %s review tomorrow instead of leaving an empty draft',async starRating=>{
  const sql=rows([auto],[{...review,auto_draft_retries:0,data:{...review.data,starRating}}],[{id}],[{allowed:true}],[]);
  expect(await prepareAutomaticDraft(id,sql,async()=>empty)).toEqual({drafted:false});
  const queries=sql.mock.calls.map((call:any)=>call[0].join('?'));
  expect(queries.some((q:string)=>q.includes('SET draft='))).toBe(false);
  const retry=queries.find((q:string)=>q.includes('auto_draft_retries=auto_draft_retries+1'));
  expect(retry).toContain("auto_attempt_at=now()+interval '1 day'");
 });
 it('leaves the draft empty for the owner after the last retry',async()=>{
  const sql=rows([auto],[{...review,auto_draft_retries:MAX_POSITIVE_DRAFT_RETRIES,data:{...review.data,starRating:'FIVE'}}],[{id}],[{allowed:true}],[{id}],[]);
  expect(await prepareAutomaticDraft(id,sql,async()=>empty)).toEqual({drafted:true});
  const queries=sql.mock.calls.map((call:any)=>call[0].join('?'));
  expect(queries.some((q:string)=>q.includes('SET draft='))).toBe(true);
  expect(queries.some((q:string)=>q.includes('auto_draft_retries=auto_draft_retries+1'))).toBe(false);
 });
 it('does not retry 1–3★ reviews',async()=>{
  const sql=rows([{...auto,draft_low_stars:true}],[{...review,auto_draft_retries:0}],[{id}],[{allowed:true}],[{id}],[]);
  expect(await prepareAutomaticDraft(id,sql,async()=>empty)).toEqual({drafted:true});
  expect(sql.mock.calls.some((call:any)=>call[0].join('?').includes('auto_draft_retries'))).toBe(false);
 });
});
