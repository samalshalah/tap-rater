import { clientFor, liveDb, LiveReviewError } from './google-business/live-review-core';
import { generateGoogleReviewUrl, normalizeGoogleReviewLink } from './google-review';
import type { ReviewActor } from './review-workspaces';

/** Shared by review requests and the website widget: one location, checked against the signed-in customer. */
export type ToolLocation = {
  id: string; business_name: string; address: string | null; google_place_id: string | null; google_review_url: string | null;
  owner_email: string; owner: string | null; parent: string | null;
};
type Sql = ReturnType<typeof liveDb>;
export type MakeClient = (owner: string) => Promise<{ getMapAnchor(location: string): Promise<{ placeId?: string }> }>;

export async function toolLocation(actor: ReviewActor, businessId: string, sql: Sql = liveDb()): Promise<ToolLocation> {
  const email = actor.kind === 'customer' ? actor.email.trim().toLowerCase() : '';
  const [row] = await sql`SELECT b.id, b.business_name, b.address, b.google_place_id, b.google_review_url, c.email AS owner_email, l.owner, l.parent
    FROM businesses b JOIN customers c ON c.id=b.customer_id
    LEFT JOIN google_review_links l ON l.business_id=b.id AND l.customer_id=b.customer_id AND l.enabled
    WHERE b.id=${businessId} AND c.account_status='active' AND marketing_location_allowed(b.id)
      AND (${actor.kind === 'admin'} OR lower(c.email)=${email})`;
  if (!row) throw new LiveReviewError('Location unavailable.', 404);
  return row as ToolLocation;
}

/** The location's own "write a review" link, from what is saved. Null until a Place ID is known. */
export function savedReviewUrl(location: Pick<ToolLocation, 'google_place_id' | 'google_review_url'>) {
  const saved = location.google_review_url ? normalizeGoogleReviewLink(location.google_review_url) : undefined;
  if (saved) return saved;
  return location.google_place_id?.trim() ? generateGoogleReviewUrl(location.google_place_id) : null;
}

/** Google's page listing every review for the place. */
export function allReviewsUrl(placeId: string | null) {
  return placeId?.trim() ? `https://search.google.com/local/reviews?placeid=${encodeURIComponent(placeId.trim())}` : null;
}

/**
 * The review link, asking Google for the Place ID once if it is not saved yet (it then stays on the business).
 * Returns null when the location is not connected to Google and no link was ever saved.
 */
export async function ensureReviewUrl(location: ToolLocation, sql: Sql = liveDb(), makeClient: MakeClient = clientFor) {
  const saved = savedReviewUrl(location);
  if (saved) return saved;
  if (!location.owner || !location.parent) return null;
  try {
    const anchor = await (await makeClient(location.owner)).getMapAnchor(location.parent.split('/').slice(-2).join('/'));
    const placeId = anchor.placeId?.trim();
    if (!placeId || !/^[A-Za-z0-9_-]{10,300}$/.test(placeId)) return null;
    await sql`UPDATE businesses SET google_place_id=${placeId}, updated_at=now() WHERE id=${location.id} AND google_place_id IS NULL`;
    location.google_place_id = placeId;
    return generateGoogleReviewUrl(placeId);
  } catch {
    return null;
  }
}
