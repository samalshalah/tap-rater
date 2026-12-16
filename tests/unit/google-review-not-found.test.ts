import {describe,it,expect,vi,afterEach} from 'vitest';
import {publishLiveReply,reconcileLiveReply,verifyAndRecoverLiveReply} from '@/lib/google-business/live-reviews';
import {REMOVED_ON_GOOGLE,REPLY_REFUSED_BY_GOOGLE} from '@/lib/google-business/live-review-actions';
import {GoogleBusinessError} from '@/lib/google-business/client';

// Dec 2026: Google's single-review read answered "not found" for reviews its list still returned, and for one it had removed.
const id='9fb3ee3b-0920-4db5-a03d-7245987a8751';
const data={reviewId:'r1',starRating:'FIVE' as const,comment:'Lovely dress',createTime:'2026-10-20T12:00:00Z',updateTime:'2026-10-20T12:00:00Z'};
const review={id,business_id:id,resource:'accounts/a/locations/l/reviews/r1',data,draft:'Thank you for visiting!',version:2,publish_state:'idle',fetched_at:'2026-12-16T20:00:00Z'};
const link={business_id:id,customer_id:id,google_subject:'subject',owner:'admin@example.com',business_name:'Norah',parent:'accounts/a/locations/l',enabled:true,auto_enabled:true,ai_consent:true,auto_four:false,auto_five:true,settings_version:1,consent_at:'2026-10-20T10:00:00Z'};
const sqlRows=(...rows:unknown[])=>{const sql=vi.fn();for(const r of rows)sql.mockResolvedValueOnce(r);return sql as any;};
const notFound=()=>new GoogleBusinessError('not_found',404);
const client=()=>({getReview:vi.fn().mockRejectedValue(notFound()),publishReply:vi.fn().mockResolvedValue({comment:review.draft})});
const text=(sql:any,call:number)=>sql.mock.calls[call][0].join('?');
afterEach(()=>vi.unstubAllEnvs());

describe('Google review "not found" handling',()=>{
 it('posts with the copy from a recent list sync when the single-review read says not found',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const google=client();
  const sql=sqlRows([review],[link],[{data,listed:true,removed:false}],[{id}],[]);
  expect(await publishLiveReply({kind:'admin'},id,2,false,sql,async()=>google as any)).toEqual({published:true});
  expect(google.publishReply).toHaveBeenCalledExactlyOnceWith(review.resource,review.draft);
  expect(text(sql,2)).toContain('l.synced_at');expect(text(sql,2)).toContain("r.publish_state='idle'");expect(sql.mock.calls[2]).toContain(id);
  expect(text(sql,4)).toContain("publish_state='published'");
 });
 it('still refuses to post when the listed copy shows the review changed',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const google=client();
  const sql=sqlRows([review],[link],[{data:{...data,comment:'Edited'},listed:true,removed:false}]);
  await expect(publishLiveReply({kind:'admin'},id,2,false,sql,async()=>google as any)).rejects.toThrow('changed on Google');
  expect(google.publishReply).not.toHaveBeenCalled();
 });
 it('takes a review Google stopped listing out of the queue and closes the alert',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const google=client();
  const sql=sqlRows([review],[link],[{data,listed:false,removed:true}],[],[{pending:false}],[]);
  expect(await publishLiveReply({kind:'admin'},id,2,false,sql,async()=>google as any)).toEqual({published:false,removed:true});
  expect(google.publishReply).not.toHaveBeenCalled();
  expect(text(sql,3)).toContain('auto_schedule_cancelled=true');expect(text(sql,3)).toContain('scheduled_at=NULL');expect(sql.mock.calls[3]).toContain(REMOVED_ON_GOOGLE);
  expect(text(sql,5)).toContain('UPDATE review_worker_alerts');
 });
 it('keeps the original error when the latest sync is too old to tell',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const google=client();
  await expect(publishLiveReply({kind:'admin'},id,2,false,sqlRows([review],[link],[{data,listed:false,removed:false}]),async()=>google as any)).rejects.toThrow('could not find');
  expect(google.publishReply).not.toHaveBeenCalled();
 });
 it('does not look up the list copy for other Google errors',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const google=client();google.getReview.mockRejectedValue(new GoogleBusinessError('unavailable',503));
  const sql=sqlRows([review],[link]);
  await expect(publishLiveReply({kind:'admin'},id,2,false,sql,async()=>google as any)).rejects.toThrow('temporarily unavailable');
  expect(sql).toHaveBeenCalledTimes(2);
 });
 it('records a reply Google refuses with 404 as final, for a person to post, instead of "uncertain"',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const google=client();google.publishReply.mockRejectedValue(notFound());
  const sql=sqlRows([review],[link],[{data,listed:true,removed:false}],[{id}],[]);
  await expect(publishLiveReply({kind:'admin'},id,2,false,sql,async()=>google as any)).rejects.toThrow(REPLY_REFUSED_BY_GOOGLE);
  expect(google.publishReply).toHaveBeenCalledTimes(1);
  expect(text(sql,4)).toContain("publish_state='idle'");expect(text(sql,4)).toContain('greatest(schedule_failures,5)');expect(sql.mock.calls[4]).toContain(REPLY_REFUSED_BY_GOOGLE);
 });
 it('still marks a timed-out write uncertain',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const google=client();google.getReview.mockResolvedValue(data);google.publishReply.mockRejectedValue(new GoogleBusinessError('unavailable',503));
  const sql=sqlRows([review],[link],[{id}],[]);
  await expect(publishLiveReply({kind:'admin'},id,2,false,sql,async()=>google as any)).rejects.toThrow('No automatic retry');
  expect(text(sql,3)).toContain("publish_state='uncertain'");
 });
 it('settles an uncertain publish for a removed review',async()=>{
  const google=client();
  const pending={...review,publish_state:'uncertain',attempted_reply:review.draft,attempted_at:new Date(Date.now()-120000).toISOString(),attempt_id:id};
  const sql=sqlRows([pending],[link],[{listed:false,removed:true}],[],[{pending:false}],[]);
  expect(await reconcileLiveReply({kind:'admin'},id,sql,async()=>google as any)).toMatchObject({resolved:true,removed:true});
  expect(text(sql,3)).toContain("publish_state='idle'");expect(sql.mock.calls[3]).toContain(id);
 });
 it('requeues a failed reply from the listed copy without moving its sync time',async()=>{
  const google=client();
  const failed={...review,schedule_failures:1,last_publish_error:'Google could not find the requested business information.'};
  const sql=sqlRows([failed],[link],[{data,listed:true,removed:false}],[{id}]);
  expect(await verifyAndRecoverLiveReply({kind:'admin'},id,id,sql,async()=>google as any,true)).toMatchObject({queued:true});
  expect(sql.mock.calls[3]).toContain(new Date(review.fetched_at).toISOString());
  expect(google.publishReply).not.toHaveBeenCalled();
 });
});
