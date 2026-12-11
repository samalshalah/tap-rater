import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireCustomerApi } from '@/lib/customer-auth';
import { LiveReviewError } from '@/lib/google-business/live-review-core';
import { briefMutation, getPostBrief, requestPostBriefScan, savePostBriefChoices } from '@/lib/post-brief/brief';

const noStore = { 'Cache-Control': 'no-store' };
const failure = (error: unknown) => {
  if (!(error instanceof LiveReviewError)) console.error('Post brief request failed', { name: error instanceof Error ? error.name : typeof error });
  return NextResponse.json({ error: error instanceof LiveReviewError ? error.message : 'The post brief is unavailable right now. Try again shortly.' }, { status: error instanceof LiveReviewError ? error.status : 503, headers: noStore });
};

export async function GET(request: Request) {
  const auth = await requireCustomerApi(); if (auth.response) return auth.response;
  const id = new URL(request.url).searchParams.get('businessId') || '';
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: 'Choose a location.' }, { status: 400 });
  try { return NextResponse.json(await getPostBrief({ kind: 'customer', email: auth.session.email }, id), { headers: noStore }); } catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  const auth = await requireCustomerApi(); if (auth.response) return auth.response;
  if (request.headers.get('origin') !== new URL(request.url).origin) return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  const raw = await request.text(); if (raw.length > 40_000) return NextResponse.json({ error: 'Request too large.' }, { status: 413 });
  let data: unknown; try { data = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }); }
  const parsed = briefMutation.safeParse(data);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message === 'Use an https:// link.' ? 'Offer links must start with https://.' : 'Check the brief fields.' }, { status: 400 });
  const actor = { kind: 'customer' as const, email: auth.session.email }, input = parsed.data;
  try {
    if (input.action === 'scan') return NextResponse.json(await requestPostBriefScan(actor, input.businessId), { headers: noStore });
    return NextResponse.json(await savePostBriefChoices(actor, input.businessId, input.version, input.choices), { headers: noStore });
  } catch (error) { return failure(error); }
}
