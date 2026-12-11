import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireCustomerApi } from '@/lib/customer-auth';
import { LiveReviewError } from '@/lib/google-business/live-review-core';
import { fetchBriefImage } from '@/lib/post-brief/image-proxy';

/** One photo from the location's website, for the browser to convert and import (Post brief > Photos from your website). */
export async function GET(request: Request) {
  const auth = await requireCustomerApi(); if (auth.response) return auth.response;
  const params = new URL(request.url).searchParams, businessId = params.get('businessId') || '', url = params.get('url') || '';
  if (!z.string().uuid().safeParse(businessId).success || !/^https:\/\//.test(url) || url.length > 2048) return NextResponse.json({ error: 'Choose a photo.' }, { status: 400 });
  try {
    const image = await fetchBriefImage({ kind: 'customer', email: auth.session.email }, businessId, url);
    return new Response(image.bytes, { headers: { 'Content-Type': image.type, 'Cache-Control': 'private, max-age=600', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'", 'X-Robots-Tag': 'noindex' } });
  } catch (error) {
    if (!(error instanceof LiveReviewError)) console.warn('Website photo fetch failed', { name: error instanceof Error ? error.name : typeof error });
    return NextResponse.json({ error: error instanceof LiveReviewError ? error.message : 'This photo is unavailable right now.' }, { status: error instanceof LiveReviewError ? error.status : 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
