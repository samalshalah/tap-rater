import { authorizedLink, liveDb } from '../google-business/live-review-core';
import { heatmapSnapshot } from '../heatmap-management';
import { comparableScans, keywordStats, type AlertScan } from '../heatmap-rank-alerts';
import type { ReviewActor } from '../review-workspaces';

/**
 * Post results (docs/post-briefs.md, "Measuring results"). Google no longer reports views per post, so this compares
 * the last 30 days with the 30 before: posts published, which keywords the posts used, the profile's calls, website
 * clicks and direction requests, and heat map rank changes for those keywords. Read-only, from saved data.
 */
type Sql = ReturnType<typeof liveDb>;
export type KeywordResult = { keyword: string; posts: number; rank: number | null; previousRank: number | null };
export type PostResults = {
  days: number; published: number; aiPublished: number; previousPublished: number;
  actions: { key: 'calls' | 'website' | 'directions'; label: string; now: number; before: number }[];
  keywords: KeywordResult[]; metricsThrough: string | null;
};

const metricLabels = { CALL_CLICKS: ['calls', 'Calls'], WEBSITE_CLICKS: ['website', 'Website clicks'], BUSINESS_DIRECTION_REQUESTS: ['directions', 'Direction requests'] } as const;

/** How many posts use each keyword (whole phrase, any case). */
export function keywordUse(keywords: string[], texts: string[]) {
  const lower = texts.map((text) => text.toLowerCase());
  return keywords.map((keyword) => ({ keyword, posts: lower.filter((text) => text.includes(keyword.toLowerCase())).length }));
}

export async function postResults(actor: ReviewActor, businessId: string, sql: Sql = liveDb(), days = 30): Promise<PostResults> {
  await authorizedLink(actor, businessId, sql);
  const posts = await sql`SELECT summary,coalesce(to_jsonb(p)->>'source','manual') AS source,published_at>now()-make_interval(days => ${days}) AS recent
    FROM google_profile_posts p WHERE business_id=${businessId} AND status='published' AND published_at>now()-make_interval(days => ${days * 2})`;
  const recent = posts.filter((post) => post.recent);
  // Google's daily numbers arrive a few days late, so both windows end at the newest day we have.
  const metrics = await sql`WITH last AS (SELECT max(day) AS day FROM google_profile_metrics_daily WHERE business_id=${businessId})
    SELECT m.metric,(SELECT day FROM last)::text AS through,
      coalesce(sum(m.value) FILTER (WHERE m.day>(SELECT day FROM last)-${days}),0)::int AS now,
      coalesce(sum(m.value) FILTER (WHERE m.day<=(SELECT day FROM last)-${days} AND m.day>(SELECT day FROM last)-${days * 2}),0)::int AS before
    FROM google_profile_metrics_daily m WHERE m.business_id=${businessId} AND m.metric IN ('CALL_CLICKS','WEBSITE_CLICKS','BUSINESS_DIRECTION_REQUESTS')
    GROUP BY m.metric`.catch(() => []);
  const actions = (Object.keys(metricLabels) as (keyof typeof metricLabels)[]).map((metric) => {
    const row = metrics.find((entry) => entry.metric === metric);
    return { key: metricLabels[metric][0], label: metricLabels[metric][1], now: Number(row?.now ?? 0), before: Number(row?.before ?? 0) };
  });
  // Keywords: the Post brief's and the heat map's, with each heat map keyword's latest and previous average rank.
  const [brief] = await sql`SELECT site->'keywords' AS keywords FROM location_post_briefs WHERE business_id=${businessId}`.catch(() => []);
  const ranks = new Map<string, { rank: number | null; previousRank: number | null }>();
  try {
    const snapshot = await heatmapSnapshot(actor, businessId, sql);
    const scans = JSON.parse(JSON.stringify(snapshot.scans)) as AlertScan[];
    for (const track of snapshot.tracks.filter((entry) => entry.active)) {
      const { latest, previous } = comparableScans(scans, track.id);
      ranks.set(track.keyword.toLowerCase(), { rank: latest ? keywordStats(latest.points, track.id).average : null, previousRank: previous ? keywordStats(previous.points, track.id).average : null });
    }
  } catch { /* No heat map for this location: keywords show without ranks. */ }
  const briefKeywords = Array.isArray(brief?.keywords) ? (brief.keywords as unknown[]).filter((value): value is string => typeof value === 'string') : [];
  const heatmapKeywords = [...ranks.keys()];
  const all = [...new Map([...heatmapKeywords, ...briefKeywords].map((keyword) => [keyword.toLowerCase(), keyword])).values()].slice(0, 20);
  const round = (value: number | null) => value === null ? null : Math.round(value * 10) / 10;
  const keywords = keywordUse(all, recent.map((post) => String(post.summary))).map((entry) => {
    const rank = ranks.get(entry.keyword.toLowerCase());
    return { ...entry, rank: round(rank?.rank ?? null), previousRank: round(rank?.previousRank ?? null) };
  });
  return {
    days, published: recent.length, aiPublished: recent.filter((post) => post.source === 'agent').length, previousPublished: posts.length - recent.length,
    actions, keywords, metricsThrough: metrics[0]?.through ? String(metrics[0].through) : null,
  };
}
