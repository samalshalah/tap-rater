import { buildGrid, type GridSettings } from './heatmap-data';
import { buildRankAlerts, comparableScans, keywordStats, type AlertScan, type KeywordStats, type RankAlerts } from './heatmap-rank-alerts';
import type { CompetitorAlerts } from './competitor-alerts';

/**
 * A client-ready heat map report (like the Semrush and Birdeye PDF reports): for each tracked keyword, the latest
 * finished scan on the map, the rank bands and how they changed, and the businesses that rank best around you.
 * Built from saved scans only, so it costs nothing extra.
 */

type ReportCompetitor = { placeId: string; title: string; rank: number; rating: number | null; reviews: number | null };
export type ReportScan = Omit<AlertScan, 'points'> & { points: (AlertScan['points'][number] & { competitors?: ReportCompetitor[] | null })[] };
export type ReportSnapshot = {
  anchor: { title: string; latitude: number; longitude: number; placeId: string } | null;
  tracks: { id: string; keyword: string; active: boolean }[];
  scans: ReportScan[];
};
export type ReportRival = { placeId: string; title: string; rating: number | null; reviews: number | null; average: number; top3: number; found: number };
export type ReportKeyword = {
  trackId: string; keyword: string; settings: GridSettings; scanDate: string; previousDate: string | null;
  center: { latitude: number; longitude: number };
  stats: KeywordStats; previous: KeywordStats | null;
  points: { index: number; row: number; column: number; latitude: number; longitude: number; state: string; rank: number | null }[];
  rivals: ReportRival[];
};
export type HeatmapReport = { business: string; keywords: ReportKeyword[]; rankAlerts: RankAlerts; competitorAlerts: CompetitorAlerts | null };

/** How many competitors each keyword lists. */
export const REPORT_RIVALS = 5;

const scanTime = (scan: ReportScan) => String(scan.submitted_at || scan.created_at || scan.period);

/** Businesses that rank around you for one keyword: best top-3 coverage first, then best average rank. */
export function reportRivals(scan: ReportScan, trackId: string, limit = REPORT_RIVALS): ReportRival[] {
  const done = scan.points.filter((p) => p.trackId === trackId && p.state === 'complete');
  const byPlace = new Map<string, { title: string; rating: number | null; reviews: number | null; ranks: number[] }>();
  for (const point of done) {
    const seen = new Set<string>();
    for (const c of point.competitors ?? []) {
      if (!c?.placeId || c.placeId === scan.anchor.placeId || seen.has(c.placeId) || !(c.rank >= 1 && c.rank <= 20)) continue;
      seen.add(c.placeId);
      const entry = byPlace.get(c.placeId) ?? { title: c.title || 'Business', rating: c.rating ?? null, reviews: c.reviews ?? null, ranks: [] };
      entry.ranks.push(c.rank);
      if (c.rating != null) entry.rating = c.rating;
      if (c.reviews != null) entry.reviews = Math.max(entry.reviews ?? 0, c.reviews);
      byPlace.set(c.placeId, entry);
    }
  }
  return [...byPlace.entries()]
    .map(([placeId, e]) => ({ placeId, title: e.title, rating: e.rating, reviews: e.reviews, average: e.ranks.reduce((s, r) => s + r, 0) / e.ranks.length, top3: done.length ? e.ranks.filter((r) => r <= 3).length / done.length : 0, found: e.ranks.length }))
    .sort((a, b) => b.top3 - a.top3 || a.average - b.average || a.title.localeCompare(b.title))
    .slice(0, limit);
}

export function buildHeatmapReport(snapshot: ReportSnapshot, competitorAlerts: CompetitorAlerts | null = null): HeatmapReport {
  const keywords: ReportKeyword[] = [];
  for (const track of snapshot.tracks.filter((t) => t.active)) {
    const { latest, previous } = comparableScans(snapshot.scans, track.id);
    if (!latest) continue;
    const settings = latest.tracks.find((t) => t.id === track.id)!.settings;
    const measured = new Map(latest.points.filter((p) => p.trackId === track.id).map((p) => [p.index, p]));
    const points = buildGrid(latest.anchor.latitude, latest.anchor.longitude, settings.size, settings.spacingKm).map((p) => {
      const m = measured.get(p.index);
      return { ...p, state: m?.state ?? 'missing', rank: m?.state === 'complete' ? m.rank : null };
    });
    keywords.push({
      trackId: track.id, keyword: settings.keyword, settings, scanDate: scanTime(latest), previousDate: previous ? scanTime(previous) : null,
      center: { latitude: latest.anchor.latitude, longitude: latest.anchor.longitude },
      stats: keywordStats(latest.points, track.id), previous: previous ? keywordStats(previous.points, track.id) : null,
      points, rivals: reportRivals(latest, track.id),
    });
  }
  return {
    business: snapshot.anchor?.title || 'Your business',
    keywords,
    rankAlerts: buildRankAlerts(snapshot.tracks, snapshot.scans),
    competitorAlerts,
  };
}
