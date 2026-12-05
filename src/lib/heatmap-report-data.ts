import { competitorAlertsSnapshot } from './competitor-alerts';
import { liveDb } from './google-business/live-reviews';
import { hasCustomerMarketingAccess } from './customer-marketing-access';
import { heatmapFeatureEnabled } from './heatmap-feature';
import { heatmapSnapshot } from './heatmap-management';
import { buildHeatmapReport, type ReportSnapshot } from './heatmap-report';
import { createReportToken, readReportToken, reportLinkSecret, validReportToken } from './heatmap-report-link';
import type { ReviewActor } from './review-workspaces';

/** Saved scans only: no paid scans run and nothing is sent to Google while a report is built. */
async function reportFor(actor: ReviewActor, businessId: string, sql: ReturnType<typeof liveDb>) {
  const [snapshot, alerts] = await Promise.all([
    heatmapSnapshot(actor, businessId, sql),
    competitorAlertsSnapshot(actor, businessId, sql).catch(() => null),
  ]);
  // Dates from the database become ISO strings, the same as the heat map page receives them.
  const plain = JSON.parse(JSON.stringify({ anchor: snapshot.anchor, tracks: snapshot.tracks, scans: snapshot.scans })) as ReportSnapshot;
  return buildHeatmapReport(plain, alerts);
}

/** The signed-in owner's report, with a fresh 30-day share link. */
export async function ownerHeatmapReport(email: string, businessId: string, db?: ReturnType<typeof liveDb>, now = Date.now()) {
  const sql = db ?? liveDb();
  const report = await reportFor({ kind: 'customer', email }, businessId, sql);
  const [owner] = await sql`SELECT b.customer_id FROM businesses b JOIN customers c ON c.id=b.customer_id WHERE b.id=${businessId} AND lower(c.email)=${email.trim().toLowerCase()} AND c.account_status='active'`;
  const secret = reportLinkSecret();
  const share = owner && secret ? createReportToken(businessId, String(owner.customer_id), secret, now) : null;
  return { report, share };
}

/** A report opened from a share link, or null when the link is wrong, expired, or the tool isn't available. */
export async function sharedHeatmapReport(token: string, db?: ReturnType<typeof liveDb>, now = Date.now()) {
  // Malformed and expired links stop here, before the database is touched.
  const parsed = readReportToken(token, now);
  if (!parsed) return null;
  try {
    const sql = db ?? liveDb();
    const [owner] = await sql`SELECT b.customer_id,c.email,c.feature_preview FROM businesses b JOIN customers c ON c.id=b.customer_id WHERE b.id=${parsed.businessId} AND c.account_status='active'`;
    if (!owner || !validReportToken(parsed, String(owner.customer_id), reportLinkSecret())) return null;
    // Same access as the heat map itself: released, or the owner's preview account, and an active package.
    if (!heatmapFeatureEnabled && owner.feature_preview !== true) return null;
    if (!await hasCustomerMarketingAccess(String(owner.email))) return null;
    return { report: await reportFor({ kind: 'admin' }, parsed.businessId, sql), expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}
