'use client';
import { useEffect, useState } from 'react';
import type { ReviewGrowth } from '@/lib/review-growth';
import type { CompetitorSnapshot } from '@/lib/competitor-ratings';

type Insights = { growth: ReviewGrowth; competitors: CompetitorSnapshot | null; competitorsError: string | null };
const panel = 'overflow-hidden rounded-lg border border-line bg-white';
const monthLabel = (m: string) => new Date(m + '-15T00:00:00Z').toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' });
const stars = (n: number | null) => n === null ? '—' : n.toFixed(1);

/** Reviews before vs since Tap Rater, plus the 5 nearest competitors' Google ratings, for one location. */
export function ReviewGrowthInsights({ businessId }: { businessId: string }) {
  const [data, setData] = useState<Insights | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  async function load(refresh = false) {
    setBusy(true);
    try { const r = await fetch(`/api/account/local/insights?businessId=${businessId}${refresh ? '&refresh=1' : ''}`, { cache: 'no-store' }); const d = await r.json(); if (!r.ok) throw new Error(d.error); setData(d); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'Review insights are unavailable.'); } finally { setBusy(false); }
  }
  useEffect(() => { setData(null); load().catch(() => undefined); }, [businessId]);
  if (error && !data) return <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{error}</p>;
  if (!data) return <p role="status" className="text-sm text-muted">Loading review growth…</p>;
  const { growth, competitors, competitorsError } = data;
  const max = Math.max(1, ...growth.months.map((m) => m.reviews));
  const startMonth = growth.startedAt?.slice(0, 7);
  const ranked = competitors ? [{ ...competitors.own, you: true }, ...competitors.competitors.map((c) => ({ ...c, you: false }))].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.reviews - a.reviews) : [];
  const position = ranked.findIndex((r) => r.you) + 1;
  const mostReviews = competitors ? Math.max(0, ...competitors.competitors.map((c) => c.reviews)) : 0;
  return <div className="grid gap-3 lg:grid-cols-2">
    <section className={panel} aria-labelledby={`growth-${businessId}`}>
      <header className="flex items-center justify-between border-b border-line p-3"><h2 id={`growth-${businessId}`} className="text-sm font-semibold">Review growth</h2><span tabIndex={0} title="New Google reviews per month, from Google's own review dates. 'Before' is the 6 months before this location started with Tap Rater. Reviews can also come from other sources.">ⓘ</span></header>
      <div className="p-4">
        {growth.before && growth.after ? <div className="grid grid-cols-3 gap-3">
          <div><span className="text-xs text-muted">Before Tap Rater</span><strong className="block text-xl">{growth.before.perMonth.toFixed(1)}</strong><span className="text-xs text-muted">reviews / month</span></div>
          <div><span className="text-xs text-muted">Since Tap Rater</span><strong className="block text-xl">{growth.after.perMonth.toFixed(1)}</strong><span className="text-xs text-muted">reviews / month</span></div>
          <div><span className="text-xs text-muted">Change</span><strong className={'block text-xl ' + (growth.change !== null && growth.change > 0 ? 'text-emerald-700' : '')}>{growth.change === null ? '—' : `${growth.change > 0 ? '+' : ''}${Math.round(growth.change * 100)}%`}</strong><span className="text-xs text-muted">{growth.after.reviews} {growth.after.reviews === 1 ? 'review' : 'reviews'} in {growth.after.days} {growth.after.days === 1 ? 'day' : 'days'}</span></div>
        </div> : <p className="text-sm text-muted">{growth.startedAt ? 'Check back after two weeks for a fair before-and-after comparison.' : 'Connect this location to Google to compare reviews before and since Tap Rater.'}</p>}
        <svg viewBox="0 0 360 96" className="mt-4 w-full" role="img" aria-label="New Google reviews per month for the last 24 months">
          {growth.months.map((m, i) => { const h = Math.round(m.reviews / max * 70), x = i * 15 + 1; return <g key={m.month}><rect x={x} y={78 - h} width={11} height={Math.max(h, 1)} rx={2} fill={startMonth && m.month >= startMonth ? '#6035ff' : '#c8d3df'}><title>{`${monthLabel(m.month)} ${m.month.slice(0, 4)}: ${m.reviews} review${m.reviews === 1 ? '' : 's'}${m.rating ? `, ${stars(m.rating)}★` : ''}`}</title></rect>{i % 6 === 0 && <text x={x} y={92} fontSize={9} fill="#64748b">{monthLabel(m.month)} {m.month.slice(2, 4)}</text>}</g>; })}
        </svg>
        <p className="mt-1 flex flex-wrap gap-3 text-xs text-muted"><span><span aria-hidden="true" className="mr-1 inline-block h-2 w-2 rounded-sm bg-[#c8d3df]" />Before Tap Rater</span><span><span aria-hidden="true" className="mr-1 inline-block h-2 w-2 rounded-sm bg-[#6035ff]" />With Tap Rater</span></p>
        {growth.multiLink && <p className="mt-3 border-t border-line pt-3 text-sm">Multi-Link page, last 30 days: <strong>{growth.multiLink.views30}</strong> opens · <strong>{growth.multiLink.reviewClicks30}</strong> taps on a review button</p>}
      </div>
    </section>
    <section className={panel} aria-labelledby={`competitors-${businessId}`}>
      <header className="flex items-center justify-between gap-2 border-b border-line p-3"><h2 id={`competitors-${businessId}`} className="text-sm font-semibold">Nearby competitors on Google</h2><button type="button" className="text-xs font-semibold text-brand underline underline-offset-2 disabled:opacity-50" disabled={busy} onClick={() => load(true)}>{busy ? 'Updating…' : 'Refresh'}</button></header>
      <div className="p-4">
        {competitors ? <>
          <p className="text-sm">{competitors.own.category ? `${competitors.own.category} · ` : ''}You rank <strong>#{position} of {ranked.length}</strong> by Google rating nearby.{mostReviews > competitors.own.reviews ? ` The busiest competitor has ${(mostReviews - competitors.own.reviews).toLocaleString()} more reviews.` : ' You have the most reviews nearby.'}</p>
          <ol className="mt-3 divide-y divide-line text-sm">{ranked.map((place, i) => <li key={place.placeId} className={'flex items-center justify-between gap-3 py-2' + (place.you ? ' font-semibold' : '')}><span className="min-w-0 truncate"><span className="mr-2 text-xs text-muted">{i + 1}</span>{place.you ? `${place.name || 'Your location'} (you)` : place.name}</span><span className="shrink-0 text-right"><span>{stars(place.rating)}★</span><span className="ml-2 text-xs text-muted">{place.reviews.toLocaleString()} reviews{!place.you && place.distanceKm !== null ? ` · ${(place.distanceKm / 1.609344).toFixed(1)} mi` : ''}</span></span></li>)}</ol>
          <p className="mt-2 text-xs text-muted">Same Google category within 3 miles. Updated {new Date(competitors.takenAt).toLocaleDateString()}.</p>
        </> : <p className="text-sm text-muted">{competitorsError || 'No competitor data yet.'}</p>}
      </div>
    </section>
  </div>;
}
