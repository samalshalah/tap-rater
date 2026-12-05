import type { GridSettings } from './heatmap-data';

/**
 * Ranking alerts: how this location's own map rankings changed for each keyword between its last two finished
 * scans. Like Semrush and Birdeye rank-drop alerts, but built from saved scans only, so it costs nothing extra.
 * Scans are only compared when the keyword, grid size, spacing, language and map center are the same.
 */

type Point = { trackId: string; index: number; state: string; rank: number | null };
export type AlertScan = {
  id: string; period: string; created_at?: string; submitted_at?: string | null;
  anchor: { placeId: string; latitude: number; longitude: number };
  tracks: { id: string; settings: GridSettings }[];
  points: Point[];
};
export type KeywordStats = { completed: number; total: number; average: number | null; top3: number; top10: number; top20: number; notFound: number };
export type RankAlert = { kind: 'lost_top3' | 'top3_down' | 'not_found_up' | 'average_down' | 'top3_up'; trackId: string; keyword: string; text: string };
export type RankAlerts = { scanDate: string | null; previousDate: string | null; alerts: RankAlert[]; waiting: boolean };

/** A share of the map has to move by this much (10 percentage points) to count as a change. */
export const SHARE_STEP = 0.1;
/** The average rank has to get this much worse to count as a drop. */
export const AVERAGE_STEP = 2;
/** A scan counts as finished when at least this share of its points for the keyword came back. */
export const FINISHED_SHARE = 0.9;

/** Rank bands for one keyword in one scan, as shares (0–1) of the points that finished. */
export function keywordStats(points: Point[], trackId: string): KeywordStats {
  const mine = points.filter((p) => p.trackId === trackId);
  const done = mine.filter((p) => p.state === 'complete');
  const found = done.filter((p) => p.rank !== null) as (Point & { rank: number })[];
  const share = (test: (rank: number | null) => boolean) => (done.length ? done.filter((p) => test(p.rank)).length / done.length : 0);
  return {
    completed: done.length,
    total: mine.length,
    average: found.length ? found.reduce((sum, p) => sum + p.rank, 0) / found.length : null,
    top3: share((r) => r !== null && r <= 3),
    top10: share((r) => r !== null && r >= 4 && r <= 10),
    top20: share((r) => r !== null && r >= 11 && r <= 20),
    notFound: share((r) => r === null),
  };
}

export const percent = (share: number) => `${Math.round(share * 100)}%`;
const sameSettings = (a: GridSettings, b: GridSettings) => a.keyword === b.keyword && a.size === b.size && a.spacingKm === b.spacingKm && a.language === b.language;
const sameCenter = (a: AlertScan['anchor'], b: AlertScan['anchor']) => a.placeId === b.placeId && a.latitude === b.latitude && a.longitude === b.longitude;
const scanTime = (scan: AlertScan) => scan.submitted_at || scan.created_at || scan.period;

/** The newest finished scan of a keyword, and the finished scan before it with the same grid and center. */
export function comparableScans<T extends AlertScan>(scans: T[], trackId: string) {
  const finished = [...scans]
    .sort((a, b) => String(scanTime(b)).localeCompare(String(scanTime(a))))
    .filter((scan) => {
      if (!scan.tracks.some((t) => t.id === trackId)) return false;
      const stats = keywordStats(scan.points, trackId);
      return stats.total > 0 && stats.completed / stats.total >= FINISHED_SHARE;
    });
  const latest = finished[0];
  if (!latest) return { latest: undefined, previous: undefined };
  const settings = latest.tracks.find((t) => t.id === trackId)!.settings;
  const previous = finished.slice(1).find((scan) => sameCenter(scan.anchor, latest.anchor) && sameSettings(scan.tracks.find((t) => t.id === trackId)!.settings, settings));
  return { latest, previous };
}

/** The single most important change for one keyword, or null when nothing moved enough to mention. */
export function rankAlertFor(trackId: string, keyword: string, now: KeywordStats, before: KeywordStats): RankAlert | null {
  const q = `“${keyword}”`;
  const alert = (kind: RankAlert['kind'], text: string): RankAlert => ({ kind, trackId, keyword, text });
  if (before.top3 > 0 && now.top3 === 0)
    return alert('lost_top3', `You no longer show in the top 3 anywhere on the map for ${q}. Last scan you did at ${percent(before.top3)} of the map.`);
  if (now.top3 <= before.top3 - SHARE_STEP)
    return alert('top3_down', `Your top-3 coverage for ${q} fell from ${percent(before.top3)} to ${percent(now.top3)} of the map.`);
  // A big gain in the top 3 outweighs a few more spots where you aren't found, or a lower average among the rest.
  const gained = now.top3 >= before.top3 + SHARE_STEP;
  if (!gained && now.notFound >= before.notFound + SHARE_STEP)
    return alert('not_found_up', `You are now not found at ${percent(now.notFound)} of the map for ${q}, up from ${percent(before.notFound)}.`);
  if (!gained && now.average !== null && before.average !== null && now.average - before.average >= AVERAGE_STEP)
    return alert('average_down', `Your average rank for ${q} slipped from ${before.average.toFixed(1)} to ${now.average.toFixed(1)}.`);
  if (gained)
    return alert('top3_up', `Your top-3 coverage for ${q} rose from ${percent(before.top3)} to ${percent(now.top3)} of the map.`);
  return null;
}

/** Ranking alerts for every active keyword: drops first, then improvements. */
export function buildRankAlerts(tracks: { id: string; keyword: string; active: boolean }[], scans: AlertScan[]): RankAlerts {
  const alerts: RankAlert[] = [];
  let scanDate: string | null = null, previousDate: string | null = null, waiting = false, compared = 0;
  for (const track of tracks.filter((t) => t.active)) {
    const { latest, previous } = comparableScans(scans, track.id);
    if (!latest) continue;
    if (!previous) { waiting = true; continue; }
    compared++;
    if (!scanDate || String(scanTime(latest)) > scanDate) scanDate = String(scanTime(latest));
    if (!previousDate || String(scanTime(previous)) > previousDate) previousDate = String(scanTime(previous));
    const found = rankAlertFor(track.id, track.keyword, keywordStats(latest.points, track.id), keywordStats(previous.points, track.id));
    if (found) alerts.push(found);
  }
  const order = { lost_top3: 0, top3_down: 1, not_found_up: 2, average_down: 3, top3_up: 4 } as const;
  return { scanDate, previousDate, alerts: alerts.sort((a, b) => order[a.kind] - order[b.kind] || a.keyword.localeCompare(b.keyword)), waiting: waiting && compared === 0 };
}
