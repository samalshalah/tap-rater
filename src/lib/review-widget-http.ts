import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireCustomerApi } from './customer-auth';
import { liveDb, LiveReviewError } from './google-business/live-review-core';
import { saveWidgetSettings, widgetLookSchema, widgetPreview, widgetSettingsSchema, widgetSnapshot } from './review-widget';

const noStore = { 'Cache-Control': 'private, no-store' };
const fail = (error: unknown, fallback: string) => {
  if (!(error instanceof LiveReviewError)) console.error('Website widget failed', error instanceof Error ? error.message : 'unknown');
  return NextResponse.json({ error: error instanceof LiveReviewError ? error.message : fallback }, { status: error instanceof LiveReviewError ? error.status : 503, headers: noStore });
};

/** Website Widget page: settings, embed code and preview for one location. */
export async function handleReviewWidget(request: Request, sql = liveDb()) {
  const auth = await requireCustomerApi(); if (auth.response) return auth.response;
  const actor = { kind: 'customer' as const, email: auth.session.email };
  if (request.method === 'GET') {
    const id = z.string().uuid().safeParse(new URL(request.url).searchParams.get('businessId'));
    if (!id.success) return NextResponse.json({ error: 'Choose a location.' }, { status: 400, headers: noStore });
    const params = new URL(request.url).searchParams;
    if (params.get('preview') === '1') {
      const look = widgetLookSchema.safeParse({ minStars: Number(params.get('minStars')), count: Number(params.get('count')), theme: params.get('theme'), layout: params.get('layout'),
        display: params.get('display'), perRow: Number(params.get('perRow')),
        colors: (() => { try { return JSON.parse(params.get('colors') || 'null'); } catch { return null; } })() });
      if (!look.success) return NextResponse.json({ error: 'Check the settings and try again.' }, { status: 400, headers: noStore });
      try { return NextResponse.json(await widgetPreview(actor, id.data, look.data, sql), { headers: noStore }); }
      catch (error) { return fail(error, 'The preview is unavailable. Please try again.'); }
    }
    try { return NextResponse.json(await widgetSnapshot(actor, id.data, sql), { headers: noStore }); }
    catch (error) { return fail(error, 'The website widget is unavailable. Please try again.'); }
  }
  if (request.headers.get('origin') !== new URL(request.url).origin) return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403, headers: noStore });
  const body = z.object({ businessId: z.string().uuid() }).merge(widgetSettingsSchema).safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'Check the details and try again.' }, { status: 400, headers: noStore });
  try { await saveWidgetSettings(actor, body.data.businessId, body.data, sql); return NextResponse.json({ ok: true }, { headers: noStore }); }
  catch (error) { return fail(error, 'Could not save. Please try again.'); }
}
