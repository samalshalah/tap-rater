import {describe,expect,it,vi} from 'vitest';
import {replyQualityIssues,reviewerFirstName,generateAutomaticReviewReply,parseAutomaticReply} from '@/lib/review-ai-provider';

describe('reviewer first name',()=>{
 it('uses a plausible first name only',()=>{
  expect(reviewerFirstName({displayName:'Omar Najjar'})).toBe('Omar');
  expect(reviewerFirstName({displayName:'haron'})).toBe('Haron');
  expect(reviewerFirstName({displayName:'A Google User'})).toBeUndefined();
  expect(reviewerFirstName({displayName:'Black Friday Daily Deals Online'})).toBeUndefined();
  expect(reviewerFirstName({displayName:'R2D2'})).toBeUndefined();
  expect(reviewerFirstName({displayName:'Sam',isAnonymous:true})).toBeUndefined();
  expect(reviewerFirstName(undefined)).toBeUndefined();
 });
});

describe('reply variety checks',()=>{
 const good='Thanks, Omar! A fresh cut before the weekend is the best kind of visit. We hope to see you in the chair again soon.';
 const replies=(friendly:string)=>({friendly,professional:'It is great to read that the appointment went smoothly from start to finish. You are always welcome back for your next cut.',personal:'Hearing that you left happy with your haircut made our day here at the shop. See you next time you are in the area.',short:'Glad the cut hit the mark. See you soon!'});
 it('rewrites stock openings and team claims',()=>{
  expect(replyQualityIssues(replies('We appreciate your kind words and are glad you had a great experience. See you soon at the shop.'),[]).join()).toContain('stock opening');
  expect(replyQualityIssues(replies('Great to hear it! Our team strives to provide excellent service to every guest who visits us.'),[]).join()).toContain('stock opening');
 });
 it('rewrites a reply that starts like a recent one',()=>{
  expect(replyQualityIssues(replies(good),['Thanks, Omar! A fresh look always helps and we hope to see you again.']).join()).toContain('starts the same way');
  expect(replyQualityIssues(replies(good),[])).toEqual([]);
 });
 it('allows staff names from the review but still blocks echoed descriptions',()=>{
  const review='Ask for haidar and ibrahim they has the best haircuts in the world';
  const named={...replies('Thank you for recommending Haidar and Ibrahim to others. A great cut is always worth the trip, and we hope to see you again soon.')};
  expect(replyQualityIssues(named,[],true,review).join()).not.toContain('friendly: echoes');
  const echoed={...replies('You said we have the best haircuts in the world, and we are proud of that. Hope to see you again before long.')};
  expect(replyQualityIssues(echoed,[],true,review).join()).toContain('friendly: echoes');
 });
});

it('gives the automatic writer the reviewer first name and the variety rules',async()=>{
 let input:{messages:{content:string}[]}|undefined;
 await generateAutomaticReviewReply('University Barber Shop',5,'Haidar gave me a great fade','friendly',async(_m,i)=>{input=i as never;return {response:JSON.stringify({reply:'Thanks, Omar! Your fade with Haidar sounds like a great start to the week. We hope to see you back in the chair soon.'})};},undefined,'Omar');
 expect(input!.messages[0].content).toContain('reviewerFirstName');
 expect(input!.messages[0].content).toContain('Do not open with');
 expect(JSON.parse(input!.messages[1].content).reviewerFirstName).toBe('Omar');
});

describe('automatic reply fallback',()=>{
 const reply=(text:string)=>({response:JSON.stringify({reply:text})});
 it('tries three times before giving up',async()=>{
  const run=vi.fn().mockResolvedValue(reply('Thank you for your review. Our team strives to provide excellent service to everyone who visits.'));
  await generateAutomaticReviewReply('Shop',5,'Great place, amazing haircuts and very timely service','friendly',run);
  expect(run).toHaveBeenCalledTimes(3);
 });
 it('posts a 4–5★ reply that only fails wording-style checks',async()=>{
  const styleOnly='We appreciate your kind words about the timely service and the cut. It was great having you in the chair today.';
  const run=vi.fn().mockResolvedValue(reply(styleOnly));
  expect(await generateAutomaticReviewReply('Shop',5,'Great place, amazing haircuts and very timely service','friendly',run)).toBe(styleOnly);
  expect(run).toHaveBeenCalledTimes(3);
  expect(await generateAutomaticReviewReply('Shop',4,'Great place, amazing haircuts and very timely service','friendly',vi.fn().mockResolvedValue(reply(styleOnly)))).toBe(styleOnly);
 });
 it('keeps a style-only reply for the owner on 1–3★ reviews',async()=>{
  const styleOnly='We appreciate your kind words about the timely service and the cut. It was great having you in the chair today.';
  const result=await generateAutomaticReviewReply('Shop',3,'Great place, amazing haircuts and very timely service','friendly',vi.fn().mockResolvedValue(reply(styleOnly)));
  expect(result).toEqual({text:styleOnly,reason:'quality_check',issues:expect.any(Array)});
 });
 it('leaves the draft empty when no attempt is usable',async()=>{
  // JSON mode returns junk, then the plain-text retries return two words: nothing complete enough to post.
  const result=await generateAutomaticReviewReply('Shop',5,'Great place, amazing haircuts','friendly',vi.fn().mockResolvedValue({response:'not json'}));
  expect(result).toMatchObject({text:''});
 });
 it('accepts a natural short mention of what the customer liked',async()=>{
  const ok='Thanks, Michael! A great fade with no appointment needed is exactly the visit we hope for. See you next time you are in Gainesville.';
  expect(await generateAutomaticReviewReply('Shop',5,"Best fade I've gotten in Gainesville. No appointment needed, quick and clean",'friendly',vi.fn().mockResolvedValue(reply(ok)),undefined,'Michael')).toBe(ok);
 });
});

// Dec 2026: Workers AI's JSON mode began stopping after 20–40 tokens, so most 4–5★ reviews got no reply.
describe('reading the model answer',()=>{
 const full='Thanks so much, Omar! We are glad the visit went well. See you again soon.';
 it.each([
  ['an object',{reply:full}],
  ['a JSON string',JSON.stringify({reply:full})],
  ['a code fence','```json\n'+JSON.stringify({reply:full})+'\n```'],
  ['raw line breaks in the string','{"reply": "Thanks so much, Omar! We are glad the visit went well.\nSee you again soon."}'],
  ['extra keys',JSON.stringify({reply:full,tone:'friendly'})],
 ])('reads %s',(_,raw)=>{expect(parseAutomaticReply(raw)?.replace(/\n/,' ')).toBe(full);});
 it('keeps the complete sentences of an answer cut off mid-string',()=>{
  expect(parseAutomaticReply('{"reply": "Thanks so much, Omar! We are glad the visit went well. See you ag')).toBe('Thanks so much, Omar! We are glad the visit went well.');
 });
 it('reads nothing from a cut-off answer with no full sentence',()=>{
  expect(parseAutomaticReply('{"reply": "Thanks so much, Om')).toBeUndefined();
 });
 it('takes plain text only when it was asked for',()=>{
  expect(parseAutomaticReply(full)).toBeUndefined();
  expect(parseAutomaticReply(full,{plainText:true})).toBe(full);
  expect(parseAutomaticReply('"'+full+'"',{plainText:true})).toBe(full);
 });
});

describe('automatic reply when JSON mode cuts the answer short',()=>{
 const good='Thank you for the kind words, Omar! It means a lot that the visit felt easy from start to finish. We hope to welcome you back soon.';
 it('asks again without JSON mode and posts the full plain-text reply',async()=>{
  const run=vi.fn()
   .mockResolvedValueOnce({response:'{"reply": "Thank you for the kind words, Omar! It means'})
   .mockResolvedValueOnce({response:good});
  expect(await generateAutomaticReviewReply('Shop',5,'Great service, very quick','friendly',run,undefined,'Omar')).toBe(good);
  expect(run.mock.calls[0][1].response_format).toEqual({type:'json_object'});
  expect(run.mock.calls[1][1].response_format).toBeUndefined();
  expect(run.mock.calls[1][1].messages[0].content).toContain('Return only the reply text itself');
 });
 it('posts a complete but short 4–5★ reply rather than leaving the review unanswered',async()=>{
  const short='Thank you so much, Omar, it was a pleasure having you visit us today.';
  const run=vi.fn().mockResolvedValue({response:short});
  expect(await generateAutomaticReviewReply('Shop',5,'Great service, very quick','friendly',run,undefined,'Omar')).toBe(short);
 });
 it('never posts a short reply for 1–3★ reviews',async()=>{
  const short='Thank you so much, Omar, it was a pleasure having you visit us today.';
  expect(await generateAutomaticReviewReply('Shop',3,'It was fine','friendly',vi.fn().mockResolvedValue({response:short}))).toMatchObject({text:'',reason:'quality_check'});
 });
 it('reports the failed checks for the worker log',async()=>{
  const result=await generateAutomaticReviewReply('Shop',5,'Great service','friendly',vi.fn().mockResolvedValue({response:'Thanks!'}));
  expect(result).toMatchObject({text:'',issues:['reply is incomplete or too brief']});
 });
});
