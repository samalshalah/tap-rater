import {describe,it,expect,vi,afterEach} from 'vitest';
import {publishLiveReply,reconcileLiveReply,verifyAndRecoverLiveReply} from '@/lib/google-business/live-reviews';
import {REPLY_REFUSED_BY_GOOGLE,GOOGLE_STILL_CHECKING,deleteRemovedReviews} from '@/lib/google-business/live-review-actions';
import {MANUAL_REPLY_NOT_TAKEN,publishIssue,replyReadyAt,MIN_REPLY_AGE_MINUTES} from '@/lib/google-business/review-publish-issues';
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
 it('deletes a review Google stopped listing and closes the alert',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const google=client();
  const sql=sqlRows([review],[link],[{data,listed:false,removed:true}],[],[{pending:false}],[]);
  expect(await publishLiveReply({kind:'admin'},id,2,false,sql,async()=>google as any)).toEqual({published:false,removed:true});
  expect(google.publishReply).not.toHaveBeenCalled();
  expect(text(sql,3)).toContain('DELETE FROM google_live_reviews');expect(sql.mock.calls[3]).toContain(id);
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
 it('tells a person to try later when Google answers a manual reply with 404 for a review it still lists',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const google=client();google.publishReply.mockRejectedValue(notFound());
  const sql=sqlRows([review],[link],[{data,listed:true,removed:false}],[{id}],[{data,listed:true,removed:false}],[]);
  await expect(publishLiveReply({kind:'admin'},id,2,false,sql,async()=>google as any)).rejects.toThrow(MANUAL_REPLY_NOT_TAKEN);
  expect(google.publishReply).toHaveBeenCalledTimes(1);
  expect(text(sql,5)).toContain("publish_state='idle'");expect(text(sql,5)).toContain('last_publish_error=NULL');
 });
 const queued={...review,scheduled_at:'2026-10-20T15:00:00Z',scheduled_version:2,schedule_consent_at:link.consent_at,schedule_failures:0};
 const listedClient=()=>({getReview:vi.fn().mockResolvedValue(data),publishReply:vi.fn().mockRejectedValue(notFound())});
 it('retries an autopilot reply later when Google answers 404 for a review it still lists',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const google=listedClient();
  const sql=sqlRows([queued],[link],[{id}],[{scheduled_at:'2026-10-20T17:00:00Z'}]);
  expect(await publishLiveReply({kind:'admin'},id,2,true,sql,async()=>google as any)).toEqual({published:false,waiting:true});
  expect(text(sql,3)).toContain('schedule_failures+1');expect(sql.mock.calls[3]).toContain(GOOGLE_STILL_CHECKING);expect(sql.mock.calls[3]).toContainEqual([2,6,24]);
 });
 it('marks an autopilot reply refused once every retry got a 404',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const google=listedClient();
  const sql=sqlRows([{...queued,schedule_failures:3}],[link],[{id}],[{scheduled_at:null}]);
  await expect(publishLiveReply({kind:'admin'},id,2,true,sql,async()=>google as any)).rejects.toThrow(REPLY_REFUSED_BY_GOOGLE);
  expect(sql.mock.calls[3]).toContain(REPLY_REFUSED_BY_GOOGLE);
 });
 it('deletes the review when the 404 is because Google removed it',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const google=listedClient();
  google.getReview.mockResolvedValueOnce(data).mockRejectedValueOnce(notFound());
  const sql=sqlRows([queued],[link],[{id}],[{data,listed:false,removed:true}],[],[{pending:false}],[]);
  expect(await publishLiveReply({kind:'admin'},id,2,true,sql,async()=>google as any)).toEqual({published:false,removed:true});
  expect(text(sql,4)).toContain('DELETE FROM google_live_reviews');
 });
 it('waits until a new review is old enough before an autopilot reply',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const google=listedClient();
  const created=new Date(Date.now()-30*60_000).toISOString();
  const fresh={...queued,scheduled_at:new Date(Date.now()-60_000).toISOString(),data:{...data,createTime:created,updateTime:created}};
  const sql=sqlRows([fresh],[link],[]);
  expect(await publishLiveReply({kind:'admin'},id,2,true,sql,async()=>google as any)).toEqual({published:false,waiting:true});
  expect(google.getReview).not.toHaveBeenCalled();expect(google.publishReply).not.toHaveBeenCalled();
  expect(text(sql,2)).toContain('SET scheduled_at=');expect(sql.mock.calls[2]).toContain(new Date(Date.parse(created)+MIN_REPLY_AGE_MINUTES*60_000).toISOString());
 });
 it('deletes reviews Google removed and keeps ones Google still returns',async()=>{
  const gone={id:'a',business_id:id,owner:'o',resource:'accounts/a/locations/l/reviews/gone'},kept={id:'b',business_id:id,owner:'o',resource:'accounts/a/locations/l/reviews/kept'};
  const google={getReview:vi.fn().mockRejectedValueOnce(notFound()).mockResolvedValueOnce(data)};
  const sql=sqlRows([gone,kept],[{listed:false,removed:true}],[],[{pending:false}],[],[]);
  expect(await deleteRemovedReviews(sql,async()=>google as any)).toBe(1);
  expect(text(sql,0)).toContain('missing<=greatest(3,total/20)');expect(text(sql,0)).toContain('l.next_page IS NULL');
  expect(text(sql,2)).toContain('DELETE FROM google_live_reviews');expect(sql.mock.calls[2]).toContain('a');
  expect(text(sql,5)).toContain('SET fetched_at=now()');expect(sql.mock.calls[5]).toContain('b');
 });
 it('labels waiting and refused replies and knows when a review is old enough',()=>{
  expect(publishIssue(GOOGLE_STILL_CHECKING)).toBe('waiting');expect(publishIssue(REPLY_REFUSED_BY_GOOGLE)).toBe('refused');expect(publishIssue('other')).toBeNull();
  expect(replyReadyAt('2026-12-21T01:00:00Z')).toBe(Date.parse('2026-12-21T03:00:00Z'));
  expect(replyReadyAt(null,'2026-12-21T01:00:00Z')).toBe(Date.parse('2026-12-21T03:00:00Z'));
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
