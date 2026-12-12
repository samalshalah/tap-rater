import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireCustomerApi } from '@/lib/customer-auth';
import { googleProfileEnabled } from '@/lib/business-optimization-feature';
import { customerFeaturePreview } from '@/lib/feature-preview';
import { LiveReviewError } from '@/lib/google-business/live-review-core';
import { agentMutation, getPostAgent, requestPlanNow, savePostAgent } from '@/lib/post-agent/agent';
import { postResults } from '@/lib/post-agent/results';
import { needsYou, needsYouAll } from '@/lib/needs-you';
import { reportDays, workDone } from '@/lib/location-results';
import { waitingReplies } from '@/lib/waiting-replies';

const noStore = { 'Cache-Control': 'no-store' };

/** The post agent writes Google posts, so it follows the Google Posts gate: released, or accounts with feature preview. */
async function customer() {
  const auth = await requireCustomerApi(); if (auth.response) return { response: auth.response };
  const email = auth.session.email.trim().toLowerCase();
  return { actor: { kind: 'customer' as const, email }, enabled: googleProfileEnabled || await customerFeaturePreview(email) };
}
const failure = (error: unknown) => {
  if (!(error instanceof LiveReviewError)) console.error('Post agent request failed', { name: error instanceof Error ? error.name : typeof error });
  return NextResponse.json({ error: error instanceof LiveReviewError ? error.message : 'The post agent is unavailable right now. Try again shortly.' }, { status: error instanceof LiveReviewError ? error.status : 503, headers: noStore });
};

export async function GET(request: Request) {
  const who = await customer(); if ('response' in who) return who.response;
  if (!who.enabled) return NextResponse.json({ available: false }, { headers: noStore });
  const params = new URL(request.url).searchParams, id = params.get('businessId') || '';
  if (params.get('view') === 'inbox') { try { return NextResponse.json(await needsYouAll(who.actor), { headers: noStore }); } catch (error) { return failure(error); } }
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: 'Choose a location.' }, { status: 400 });
  try {
    if (params.get('view') === 'needs') return NextResponse.json(await needsYou(who.actor, id), { headers: noStore });
    if (params.get('view') === 'results') return NextResponse.json(await postResults(who.actor, id), { headers: noStore });
    if (params.get('view') === 'done') return NextResponse.json(await workDone(who.actor, id, undefined, reportDays(params.get('days'))), { headers: noStore });
    if (params.get('view') === 'replies') return NextResponse.json(await waitingReplies(who.actor, id), { headers: noStore });
    return NextResponse.json(await getPostAgent(who.actor, id), { headers: noStore });
  } catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  const who = await customer(); if ('response' in who) return who.response;
  if (!who.enabled) return NextResponse.json({ error: 'The post agent isn’t available for this account yet.' }, { status: 410, headers: noStore });
  if (request.headers.get('origin') !== new URL(request.url).origin) return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  const raw = await request.text(); if (raw.length > 4_000) return NextResponse.json({ error: 'Request too large.' }, { status: 413 });
  let data: unknown; try { data = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }); }
  const parsed = agentMutation.safeParse(data);
  if (!parsed.success) return NextResponse.json({ error: 'Check the post agent settings.' }, { status: 400 });
  const input = parsed.data;
  try {
    if (input.action === 'planNow') return NextResponse.json(await requestPlanNow(who.actor, input.businessId), { headers: noStore });
    return NextResponse.json(await savePostAgent(who.actor, input.businessId, input.version, input.settings), { headers: noStore });
  } catch (error) { return failure(error); }
}
