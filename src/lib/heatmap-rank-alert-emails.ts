import { buildEmailHtml, sendEmail } from './email';
import { liveDb } from './google-business/live-reviews';
import { heatmapFeatureEnabled } from './heatmap-feature';
import { heatmapSnapshot } from './heatmap-management';
import { buildRankAlerts, type AlertScan, type RankAlert } from './heatmap-rank-alerts';

/**
 * Ranking-drop emails. Once a day (with the Local Pro jobs), each location with heat map keywords is checked with the
 * same rules as the "Ranking alerts" card on the Heat Map. When its newest finished scan shows a drop, the owner gets
 * one email listing the drops for all their locations. Saved scans only: nothing is paid for or sent to Google.
 * Each location is emailed at most once per scan (a row in local_pro_notices, kind 'rank_drop', claimed before sending).
 * Opt-in: only locations with "Ranking drops" switched on in the owner's email settings.
 */
type Sql = ReturnType<typeof liveDb>;
type Snapshot = { tracks: { id: string; keyword: string; active: boolean }[]; scans: AlertScan[] };
type Deps = { send?: typeof sendEmail; released?: boolean; snapshot?: (businessId: string, sql: Sql) => Promise<Snapshot> };
export type RankDropLocation = { businessId: string; name: string; drops: RankAlert[] };

const SITE = 'https://taprater.com';
export const RANK_DROP_KIND = 'rank_drop';
/** Only scans from the last 8 days are emailed about, so an old scan never triggers an email. */
export const FRESH_DAYS = 8;

export const rankDrops = (alerts: RankAlert[]) => alerts.filter((a) => a.kind !== 'top3_up');

/** The email for one owner: each location's drops, and a link to its heat map. */
export function rankDropEmail(locations: RankDropLocation[]) {
  const first = locations[0], single = locations.length === 1, count = locations.reduce((n, l) => n + l.drops.length, 0);
  const subject = single ? `Ranking drop on Google Maps: ${first.name}` : `Ranking drops on Google Maps for ${locations.length} locations`;
  const body = locations.flatMap((l) => [single ? '' : l.name, ...l.drops.map((d) => d.text)]).filter(Boolean);
  body.push('Common causes: a competitor got new reviews or updated their profile, your Google profile changed, or Google reshuffled results. The heat map shows where you dropped and who ranks there now.');
  const url = single ? `${SITE}/account/heatmap?location=${encodeURIComponent(first.businessId)}` : `${SITE}/account/heatmap`;
  return {
    subject,
    html: buildEmailHtml({
      eyebrow: 'RANKING ALERT',
      title: single ? `${first.name} dropped on Google Maps` : 'Your Google Maps rankings dropped',
      intro: `Your latest heat map scan found ${count === 1 ? 'a drop' : `${count} drops`} compared with the scan before.`,
      body,
      cta: { label: 'See your heat map', url },
      footer: 'You get this email because you switched on ranking-drop emails. Turn them off any time under Locations → Email alerts.',
    }),
  };
}

async function trackedLocations(sql: Sql, released: boolean) {
  // Only locations whose owner switched on "Ranking drops" in their email settings (off unless they choose it).
  return sql`SELECT b.id AS business_id, b.customer_id, b.business_name, c.email
    FROM businesses b JOIN customers c ON c.id=b.customer_id
    JOIN review_email_preferences ep ON ep.business_id=b.id AND ep.customer_id=c.id AND ep.rank_drop
    WHERE c.account_status='active' AND b.status IS DISTINCT FROM 'marketing_removed' AND marketing_location_allowed(b.id)
      AND (${released} OR c.feature_preview)
      AND EXISTS (SELECT 1 FROM customer_marketing_access ma WHERE ma.customer_id=c.id AND ma.status IN ('active','testing') AND (ma.expires_at IS NULL OR ma.expires_at>now()))
      AND EXISTS (SELECT 1 FROM local_heatmap_tracks t WHERE t.business_id=b.id AND t.active)
      AND EXISTS (SELECT 1 FROM local_rank_runs r WHERE r.business_id=b.id AND r.created_at>now()-make_interval(days => ${FRESH_DAYS}))
    ORDER BY c.email, b.business_name`;
}

async function loadSnapshot(businessId: string, sql: Sql): Promise<Snapshot> {
  const s = await heatmapSnapshot({ kind: 'admin' }, businessId, sql);
  // Dates from the database become ISO strings, the same as the Heat Map page receives them.
  return JSON.parse(JSON.stringify({ tracks: s.tracks, scans: s.scans })) as Snapshot;
}

/** Claims a notice before sending; false when it was already sent. Throws if the database doesn't accept the kind yet. */
async function claim(sql: Sql, customerId: string, key: string) {
  const rows = await sql`INSERT INTO local_pro_notices (customer_id,kind,key) VALUES (${customerId},${RANK_DROP_KIND},${key}) ON CONFLICT DO NOTHING RETURNING key`;
  return rows.length > 0;
}
async function release(sql: Sql, customerId: string, keys: string[]) {
  for (const key of keys) await sql`DELETE FROM local_pro_notices WHERE customer_id=${customerId} AND kind=${RANK_DROP_KIND} AND key=${key}`;
}

export async function sendRankDropAlerts(sql: Sql, now: Date, deps: Deps = {}) {
  const send = deps.send ?? sendEmail, snapshot = deps.snapshot ?? loadSnapshot;
  const byCustomer = new Map<string, { email: string; locations: (RankDropLocation & { key: string })[] }>();
  for (const l of await trackedLocations(sql, deps.released ?? heatmapFeatureEnabled)) {
    try {
      const data = await snapshot(String(l.business_id), sql);
      const result = buildRankAlerts(data.tracks, data.scans), drops = rankDrops(result.alerts);
      if (!drops.length || !result.scanDate) continue;
      if (now.getTime() - new Date(result.scanDate).getTime() > FRESH_DAYS * 86_400_000) continue;
      const entry = byCustomer.get(String(l.customer_id)) ?? { email: String(l.email), locations: [] };
      entry.locations.push({ businessId: String(l.business_id), name: String(l.business_name), drops, key: `${l.business_id}:${result.scanDate.slice(0, 10)}` });
      byCustomer.set(String(l.customer_id), entry);
    } catch { /* One location's data problem doesn't stop the others. */ }
  }
  let sent = 0;
  for (const [customerId, entry] of byCustomer) {
    const fresh: typeof entry.locations = [];
    for (const l of entry.locations) if (await claim(sql, customerId, l.key)) fresh.push(l);
    if (!fresh.length) continue;
    const email = rankDropEmail(fresh);
    const result = await send({ to: entry.email, subject: email.subject, html: email.html, delivery: { messageType: 'heatmap_rank_drop', audience: 'customer', entityType: 'customer', entityId: customerId } });
    // A failed send gives the claims back, so tomorrow's run tries again.
    if (!result.sent) { await release(sql, customerId, fresh.map((l) => l.key)); continue; }
    sent++;
  }
  return sent;
}
