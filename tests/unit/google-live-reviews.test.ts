import {describe,it,expect,vi,afterEach} from 'vitest';
import {authorizedLink,isAutomaticCandidate,publishLiveReply,reconcileLiveReply,syncLiveReviews,suggestLiveReply,saveLiveSettings,bindGoogleLocation,stopLiveReviews,verifyAndRecoverLiveReply} from '@/lib/google-business/live-reviews';
const id='9fb3ee3b-0920-4db5-a03d-7245987a8751';
const data={reviewId:'r1',starRating:'FIVE' as const,comment:'Lovely dress',createTime:'2026-10-20T12:00:00Z',updateTime:'2026-10-20T12:00:00Z'};
const review={id,business_id:id,resource:'accounts/a/locations/l/reviews/r1',data,draft:'Thank you for visiting!',version:2,publish_state:'idle'};
const link={business_id:id,customer_id:id,google_subject:'subject',owner:'admin@example.com',business_name:'Norah',parent:'accounts/a/locations/l',enabled:true,auto_enabled:true,ai_consent:true,auto_four:false,auto_five:true,settings_version:1,consent_at:'2026-10-20T10:00:00Z'};
const sqlRows=(...rows:unknown[])=>{const sql=vi.fn();for(const r of rows)sql.mockResolvedValueOnce(r);return sql as any;};
const client=()=>({updateProfile:vi.fn(),getProfileFields:vi.fn(),listCategories:vi.fn(),getBusinessDetails:vi.fn(),getMapAnchor:vi.fn(),getProfile:vi.fn(),getPerformance:vi.fn(),getReview:vi.fn().mockResolvedValue(data),publishReply:vi.fn().mockResolvedValue({comment:review.draft}),listReviews:vi.fn().mockResolvedValue({reviews:[data],nextPageToken:'next'}),listLocations:vi.fn(),listAccounts:vi.fn(),createLocalPost:vi.fn(),createMedia:vi.fn(),updateNotificationSetting:vi.fn(),getGoogleUpdated:vi.fn()});
afterEach(()=>vi.unstubAllEnvs());
describe('live Google review safety',()=>{
 it('uses the confirmed Google name and address for a new service workspace atomically with binding',async()=>{
  const google=client();google.listLocations.mockResolvedValue({locations:[{name:'locations/l',title:'Dubai Shawarma & Cafe',storefrontAddress:{addressLines:['10180 Lakeridge Pkwy'],locality:'Ashland',administrativeArea:'VA',postalCode:'23005'}}]} as any);
  const sql=sqlRows([{customer_id:id}],[{google_subject:'subject'}],[{business_id:id}]);
  expect(await bindGoogleLocation('customer:client@example.com',id,'accounts/a','locations/l',sql,async()=>google,'client@example.com')).toEqual({linked:true});
  expect(google.updateNotificationSetting).not.toHaveBeenCalled(); // No topic configured: nothing to register.
  const write=sql.mock.calls[2];expect(write).toContain('Dubai Shawarma & Cafe');expect(write).toContain('10180 Lakeridge Pkwy, Ashland, VA, 23005');expect(write[0].join('?')).toContain('FROM linked l,customers c');expect(write[0].join('?')).toContain('c.marketing_onboarding_completed_at IS NULL');expect(write[0].join('?')).not.toContain('google_place_id=NULL');expect(write[0].join('?')).not.toContain('google_review_url=NULL');
 });
 it('turns on instant review alerts for the Google account when a location is linked, without failing the link if Google refuses',async()=>{
  vi.stubEnv('GOOGLE_PUBSUB_TOPIC','projects/taprater-review-replies/topics/tap-rater-reviews');
  const google=client();google.listLocations.mockResolvedValue({locations:[{name:'locations/l',title:'Shop'}]} as any);
  expect(await bindGoogleLocation('admin@example.com',id,'accounts/a','locations/l',sqlRows([{customer_id:id}],[{google_subject:'subject'}],[{business_id:id}]),async()=>google)).toEqual({linked:true});
  expect(google.updateNotificationSetting).toHaveBeenCalledWith('accounts/a','projects/taprater-review-replies/topics/tap-rater-reviews',['NEW_REVIEW','UPDATED_REVIEW','GOOGLE_UPDATE']);
  const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
  google.updateNotificationSetting.mockRejectedValueOnce(Object.assign(new Error('secret raw detail'),{reason:'PUBSUB_TOPIC_NOT_IN_CALLER_PROJECT'}));
  expect(await bindGoogleLocation('admin@example.com',id,'accounts/a','locations/l',sqlRows([{customer_id:id}],[{google_subject:'subject'}],[{business_id:id}]),async()=>google)).toEqual({linked:true});
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('PUBSUB_TOPIC_NOT_IN_CALLER_PROJECT'));expect(String(warn.mock.calls[0][0])).not.toContain('secret raw detail');
  warn.mockRestore();
 });
 it('keeps pagination and progress totals scoped to the selected location',async()=>{
  const google=client();google.listReviews.mockResolvedValue({reviews:[data],nextPageToken:'next-page',totalReviewCount:605} as any);
  const sql=sqlRows([{...link,next_page:'stale-page'}],[{id,next_page:'selected-page',sync_run:id}],[],[],[]);
  await syncLiveReviews({kind:'admin'},id,sql,async()=>google);
  expect(google.listReviews).toHaveBeenCalledExactlyOnceWith(link.parent,'selected-page');expect(google.listAccounts).not.toHaveBeenCalled();expect(google.listLocations).not.toHaveBeenCalled();
  const update=sql.mock.calls.find((c:any)=>c[0].join('?').includes('SET review_total='));expect(update).toContain(605);expect(update).toContain(id);expect(update[0].join('?')).toContain('WHERE business_id=');
 });
 it('binds authorization to active customer ownership and the same Google identity',async()=>{
  const sql=sqlRows([]);await expect(authorizedLink({kind:'customer',email:'other@example.com'},id,sql)).rejects.toMatchObject({status:404});
  const query=sql.mock.calls[0][0].join('?');expect(query).toContain('b.customer_id=l.customer_id');expect(query).toContain('g.google_subject=l.google_subject');expect(query).toContain("c.account_status='active'");expect(sql.mock.calls[0]).toContain('other@example.com');
 });
 it('keeps publishing locked before activation without touching credentials or storage',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','false');const sql=vi.fn(),factory=vi.fn();
  await expect(publishLiveReply({kind:'admin'},id,2,false,sql as any,factory)).rejects.toThrow('locked');expect(sql).not.toHaveBeenCalled();expect(factory).not.toHaveBeenCalled();
 });
 it('refuses sample IDs and unavailable reviews before calling Google',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const factory=vi.fn();await expect(publishLiveReply({kind:'admin'},id,2,false,sqlRows([]),factory)).rejects.toMatchObject({status:404});expect(factory).not.toHaveBeenCalled();
 });
 it('does not replace a reply changed directly on Google',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const google=client();google.getReview.mockResolvedValue({...data,reviewReply:{comment:'Owner replied elsewhere'}} as any);
  await expect(publishLiveReply({kind:'admin'},id,2,false,sqlRows([review],[link]),async()=>google)).rejects.toThrow('changed on Google');expect(google.publishReply).not.toHaveBeenCalled();
 });
 it('does not publish after a concurrent publisher wins the claim',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const google=client(),sql=sqlRows([review],[link],[],[{version:2,publish_state:'publishing'}]);
  await expect(publishLiveReply({kind:'admin'},id,2,false,sql,async()=>google)).rejects.toThrow('already claimed this review');expect(google.publishReply).not.toHaveBeenCalled();
  const query=sql.mock.calls[2][0].join('?');expect(query).toContain('r.version=');expect(query).toContain('l.enabled');expect(query).toContain('g.google_subject=l.google_subject');
 });
 it('records an uncertain outcome on timeout and never retries the write',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const google=client();google.publishReply.mockRejectedValue(new Error('timeout'));const sql=sqlRows([review],[link],[{id}],[]);
  await expect(publishLiveReply({kind:'admin'},id,2,false,sql,async()=>google)).rejects.toThrow('No automatic retry');expect(google.publishReply).toHaveBeenCalledTimes(1);expect(sql.mock.calls[3][0].join('?')).toContain("publish_state='uncertain'");
 });
 it('lets the authenticated client submit exactly the saved text and persists confirmation',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const google=client(),sql=sqlRows([review],[link],[{id}],[]);
  expect(await publishLiveReply({kind:'customer',email:'owner@example.com'},id,2,false,sql,async()=>google)).toEqual({published:true});expect(google.publishReply).toHaveBeenCalledWith(review.resource,review.draft);expect(sql.mock.calls[3][0].join('?')).toContain("publish_state='published'");
 });
 it('reconciles a timed-out publish using a read only',async()=>{
  const google=client();google.getReview.mockResolvedValue({...data,reviewReply:{comment:review.draft}} as any);
  const sql=sqlRows([{...review,publish_state:'uncertain',attempted_reply:review.draft,attempted_at:new Date(Date.now()-120000).toISOString(),attempt_id:id}],[link],[{id}],[{pending:false}],[]);
  expect(await reconcileLiveReply({kind:'admin'},id,sql,async()=>google)).toEqual({resolved:true,published:true,alreadyReplied:false,queued:false,needsAttention:false});expect(google.publishReply).not.toHaveBeenCalled();
 });
 it('checks Google before requeuing a failed reply and preserves exact consent from Postgres',async()=>{
  const google=client();
  const failed={...review,schedule_failures:0,last_publish_error:'Concurrent queue update'};
  const sql=sqlRows([failed],[link],[{id}]);
  expect(await verifyAndRecoverLiveReply({kind:'admin'},id,id,sql,async()=>google)).toMatchObject({queued:true});
  expect(google.getReview).toHaveBeenCalledExactlyOnceWith(review.resource);
  expect(google.publishReply).not.toHaveBeenCalled();
  const [query,...parameters]=sql.mock.calls[2];
  expect(query.join('?')).toContain('schedule_consent_at=l.consent_at');
  expect(query.join('?')).toContain('l.settings_version=');
  expect(parameters).not.toContain(link.consent_at);
 });
 it('writes a fresh draft (and posts nothing) when an autopilot 4-5 star review changed on Google',async()=>{
  const google=client();
  google.getReview.mockResolvedValue({...data,comment:'Changed after the draft'});
  const sql=sqlRows([{...review,schedule_failures:1}],[link],[]);
  expect(await verifyAndRecoverLiveReply({kind:'admin'},id,id,sql,async()=>google)).toMatchObject({queued:false,needsAttention:false});
  const update=sql.mock.calls[2][0].join('?');
  expect(update).toContain("draft=''");expect(update).toContain('draft_generated_at=NULL');expect(update).not.toContain('auto_schedule_cancelled=true');
  expect(google.publishReply).not.toHaveBeenCalled();
 });
 it('marks a changed review that a person approved as finished and edited on Google, without posting',async()=>{
  const google=client();
  google.getReview.mockResolvedValue({...data,comment:'Changed after the draft'});
  const sql=sqlRows([{...review,schedule_failures:1,approved_version:1}],[link],[]);
  expect(await verifyAndRecoverLiveReply({kind:'admin'},id,id,sql,async()=>google)).toMatchObject({queued:false,needsAttention:false,editedOnGoogle:true});
  expect(sql.mock.calls[2][0].join('?')).toContain('auto_schedule_cancelled=true');
  expect(sql.mock.calls[2][0].join('?')).toContain('google_edited_at=CASE WHEN');
  expect(google.publishReply).not.toHaveBeenCalled();
 });
 it('records an existing Google reply without sending another',async()=>{
  const google=client();
  google.getReview.mockResolvedValue({...data,reviewReply:{comment:'Already answered elsewhere'}});
  const sql=sqlRows([{...review,schedule_failures:1}],[link],[{id}],[{pending:true}]);
  expect(await verifyAndRecoverLiveReply({kind:'admin'},id,id,sql,async()=>google)).toMatchObject({alreadyReplied:true,queued:false});
  expect(google.publishReply).not.toHaveBeenCalled();
 });
 it('syncs a page without overwriting local drafts or deleting unseen later pages',async()=>{
  const google=client(),sql=sqlRows([link],[{id}],[],[],[]);expect(await syncLiveReviews({kind:'admin'},id,sql,async()=>google)).toEqual({imported:1,more:true});
  expect(google.listReviews).toHaveBeenCalledWith(link.parent,undefined);const upsert=sql.mock.calls[2][0].join('?');for(const bad of ['draft=EXCLUDED','draft=?',",draft=''"])expect(upsert).not.toContain(bad);expect(upsert).toContain("draft=CASE WHEN ");expect(upsert).toContain("THEN '' ELSE google_live_reviews.draft END");expect(upsert).toContain("NOT IN ('publishing','uncertain')");expect(sql.mock.calls.some((c:any)=>c[0].join('?').includes('DELETE FROM'))).toBe(false);
 });
 it('rejects mismatched resource paths returned by Google',async()=>{
  const google=client();google.listReviews.mockResolvedValue({reviews:[{...data,name:'accounts/other/locations/other/reviews/r1'}]} as any);const sql=sqlRows([link],[{id}],[],[]);
  await expect(syncLiveReviews({kind:'admin'},id,sql,async()=>google)).rejects.toThrow('different location');expect(sql.mock.calls.some((c:any)=>c[0].join('?').includes('INSERT INTO'))).toBe(false);
 });
 it.each([data,{...data,comment:''}])('requires AI consent before suggestions or quota use (%j)',async reviewData=>{
  const generate=vi.fn(),sql=sqlRows([{...review,data:reviewData}],[{...link,ai_consent:false}]);
  await expect(suggestLiveReply({kind:'customer',email:'owner@example.com'},id,sql,generate)).rejects.toThrow('Turn on AI replies');
  expect(generate).not.toHaveBeenCalled();expect(sql).toHaveBeenCalledTimes(2);
 });
 it('generates suggestions only after consent and quota are confirmed',async()=>{
  const suggestions={friendly:'Thanks for visiting'},generate=vi.fn().mockResolvedValue(suggestions);
  const sql=sqlRows([review],[link],[{business_id:id}],[{allowed:true}]);
  expect(await suggestLiveReply({kind:'customer',email:'owner@example.com'},id,sql,generate)).toEqual(suggestions);
  expect(generate).toHaveBeenCalledWith('Norah',5,'Lovely dress',undefined,{businessId:id,customerId:id,service:'review_manual'},undefined);
 });
 it('requires quota before transmitting real reviews',async()=>{
  const generate=vi.fn();await expect(suggestLiveReply({kind:'admin'},id,sqlRows([review],[link],[]),generate)).rejects.toMatchObject({status:429});expect(generate).not.toHaveBeenCalled();
 });
 it('only auto-posts new selected positive reviews without drafts or existing replies',()=>{
  expect(isAutomaticCandidate(data,'',link)).toBe(true);for(const starRating of ['ONE','TWO','THREE','FOUR'])expect(isAutomaticCandidate({...data,starRating:starRating as any},'',link)).toBe(false);
  expect(isAutomaticCandidate(data,'human draft',link)).toBe(false);expect(isAutomaticCandidate({...data,reviewReply:{comment:'Existing'}},'',link)).toBe(false);expect(isAutomaticCandidate({...data,createTime:'2026-10-19T12:00:00Z'},'',link)).toBe(false);
 });
 it('requires explicit live automatic consent and activation',async()=>{
  vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');await expect(saveLiveSettings({kind:'admin'},{businessId:id,aiConsent:true,autoEnabled:true,four:false,five:true,style:'friendly',version:1,confirmAutomaticPosting:false},sqlRows([link]))).rejects.toThrow('expressly confirmed');
 });
 it('does not assign a Google location until an actual review read succeeds',async()=>{
  const google=client();google.listLocations.mockResolvedValue({locations:[{name:'locations/l',title:'Norah'}]});google.listReviews.mockRejectedValue(new Error('quota zero'));const sql=sqlRows([{customer_id:id}],[{google_subject:'subject'}]);
  await expect(bindGoogleLocation('admin@example.com',id,'accounts/a','locations/l',sql,async()=>google)).rejects.toThrow('quota zero');expect(sql).toHaveBeenCalledTimes(2);
 });
 it('can stop local access even when the Google connection is missing',async()=>{
  const sql=sqlRows([{business_id:id}]);expect(await stopLiveReviews({kind:'customer',email:'owner@example.com'},id,sql)).toEqual({stopped:true});expect(sql.mock.calls[0][0].join('?')).not.toContain('google_business_connections');
 });
});

it('skips a repeated start after completion without calling Google or writing data',async()=>{
 const google=client(),sql=sqlRows([{...link,next_page:null,synced_at:new Date().toISOString()}]);
 expect(await syncLiveReviews({kind:'admin'},id,sql,async()=>google)).toEqual({imported:0,more:false});
 expect(sql).toHaveBeenCalledTimes(1);expect(google.listReviews).not.toHaveBeenCalled();
});
it('finishing a run schedules the next check from completion and preserves saved reviews and replies',async()=>{
 const google=client();google.listReviews.mockResolvedValue({reviews:[data],totalReviewCount:723} as any);
 const sql=sqlRows([link],[{id,next_page:'last-page',sync_run:id}],[],[],[]);
 expect(await syncLiveReviews({kind:'admin'},id,sql,async()=>google)).toEqual({imported:1,more:false});
 expect(google.listReviews).toHaveBeenCalledExactlyOnceWith(link.parent,'last-page');
 const queries=sql.mock.calls.map((c:any)=>c[0].join('?'));
 expect(queries.some((q:string)=>q.includes('DELETE FROM'))).toBe(false);
 const insert=queries.find((q:string)=>q.includes('INSERT INTO'));for(const bad of ['draft=EXCLUDED','draft=?',",draft=''"])expect(insert).not.toContain(bad);expect(insert).toContain("draft=CASE WHEN ");expect(insert).toContain("THEN '' ELSE google_live_reviews.draft END");
 expect(queries.find((q:string)=>q.includes('SET review_total='))).toContain("ELSE ?*interval '1 minute' END");
 expect(queries.find((q:string)=>q.includes('SET review_total='))).toContain('initial_import_completed_at=CASE');
 expect(queries[1]).toContain("synced_at<now()-interval '15 minutes'");
 expect(queries[1]).toContain('RETURNING business_id,next_page,sync_run');
});
it('does not call the provider when another request wins the sync claim',async()=>{
 const google=client(),sql=sqlRows([link],[]);
 await expect(syncLiveReviews({kind:'admin'},id,sql,async()=>google)).rejects.toMatchObject({status:409});
 expect(google.listReviews).not.toHaveBeenCalled();
});

it.each([false,true])('blocks draft-only manual/automatic publishing (%s) before Google access',async automatic=>{
 vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const factory=vi.fn();
 await expect(publishLiveReply({kind:'admin'},id,2,automatic,sqlRows([review],[{...link,reviews_draft_only:true}]),factory)).rejects.toMatchObject({status:403});
 expect(factory).not.toHaveBeenCalled();
});
it('blocks autopilot opt-in for draft-only subscribers',async()=>{
 vi.stubEnv('GOOGLE_REVIEWS_PUBLISHING_ENABLED','true');const sql=sqlRows([{...link,reviews_draft_only:true}]);
 await expect(saveLiveSettings({kind:'admin'},{businessId:id,aiConsent:true,autoEnabled:true,four:true,five:true,style:'friendly',version:1,confirmAutomaticPosting:true},sql)).rejects.toMatchObject({status:403});
 expect(sql).toHaveBeenCalledTimes(1);
});
