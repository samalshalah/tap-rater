import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireCustomerApi } from './customer-auth';
import { liveDb, LiveReviewError } from './google-business/live-review-core';
import { queueReviewRequests, requestSettingsSchema, reviewRequestsSnapshot, saveRequestSettings, sendSchema } from './review-requests';
import { saveWidgetSettings, widgetSettingsSchema, widgetSnapshot } from './review-widget';

const noStore = { 'Cache-Control': 'private, no-store' };
const fail = (error: unknown, fallback: string) => {
  if (!(error instanceof LiveReviewError)) console.error('Get more reviews failed', error instanceof Error ? error.message : 'unknown');
  return NextResponse.json({ error: error instanceof LiveReviewError ? error.message : fallback }, { status: error instanceof LiveReviewError ? error.status : 503, headers: noStore });
};

/** Get More Reviews page: email review requests and the website widget for one location. */
export async function handleGetMoreReviews(request: Request, sql = liveDb()) {
  const auth = await requireCustomerApi(); if (auth.response) return auth.response;
  const actor = { kind: 'customer' as const, email: auth.session.email };
  if (request.method === 'GET') {
    const id = z.string().uuid().safeParse(new URL(request.url).searchParams.get('businessId'));
    if (!id.success) return NextResponse.json({ error: 'Choose a location.' }, { status: 400, headers: noStore });
    try {
      const [requests, widget] = await Promise.all([reviewRequestsSnapshot(actor, id.data, sql), widgetSnapshot(actor, id.data, sql)]);
      return NextResponse.json({ requests, widget }, { headers: noStore });
    } catch (error) { return fail(error, 'Get More Reviews is unavailable. Please try again.'); }
  }
  if (request.headers.get('origin') !== new URL(request.url).origin) return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403, headers: noStore });
  const body = z.discriminatedUnion('action', [
    z.object({ action: z.literal('send'), businessId: z.string().uuid() }).merge(sendSchema),
    z.object({ action: z.literal('requestSettings'), businessId: z.string().uuid() }).merge(requestSettingsSchema),
    z.object({ action: z.literal('widget'), businessId: z.string().uuid() }).merge(widgetSettingsSchema),
  ]).safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'Check the details and try again.' }, { status: 400, headers: noStore });
  try {
    const input = body.data;
    if (input.action === 'send') return NextResponse.json(await queueReviewRequests(actor, input.businessId, input, sql), { headers: noStore });
    if (input.action === 'requestSettings') await saveRequestSettings(actor, input.businessId, input, sql);
    else await saveWidgetSettings(actor, input.businessId, input, sql);
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (error) { return fail(error, 'Could not save. Please try again.'); }
}
