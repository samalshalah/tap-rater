/**
 * Why a reply did not post, in categories a person can act on (Dec 2026).
 *
 * Google answered "not found" to replies sent 25-40 minutes after a new review was written (5 reviews, Dec 20-21),
 * while the same reviews stayed in its list; no reply sent later than 1 hour after the review was refused (167 of 167).
 * So autopilot waits until a review is at least MIN_REPLY_AGE_MINUTES old, and a "not found" answer for a review
 * Google still lists is retried later instead of being final. A review Google stopped listing is deleted.
 */
export const MIN_REPLY_AGE_MINUTES = 120;
/** Hours to wait before each retry after Google answered "not found" for a review it still lists. */
export const NOT_FOUND_RETRY_HOURS = [2, 6, 24] as const;

export const REMOVED_ON_GOOGLE = 'Google no longer lists this review, so it was probably removed. Nothing was posted.';
export const GOOGLE_STILL_CHECKING = 'Google is still checking this new review and did not take the reply yet. Tap Rater will try again automatically.';
export const REPLY_REFUSED_BY_GOOGLE = 'Google would not accept a reply to this review through its API. Reply to it in Google Business Profile.';
export const MANUAL_REPLY_NOT_TAKEN = 'Google did not take this reply yet. New reviews can take a few hours to finish Google\'s checks. Nothing was posted. Try again later, or reply in Google Business Profile.';

export type PublishIssue = 'waiting' | 'refused';

/** The category for a saved publish error, or null when the error needs no special label. */
export function publishIssue(error: string | null | undefined): PublishIssue | null {
  if (error === GOOGLE_STILL_CHECKING) return 'waiting';
  if (error === REPLY_REFUSED_BY_GOOGLE) return 'refused';
  return null;
}

/** When a new review is old enough for an automatic reply. Reviews without a Google time use the time Tap Rater saw them. */
export function replyReadyAt(createTime: string | null | undefined, seenAt?: string | Date | null): number {
  const created = Date.parse(String(createTime || ''));
  const base = Number.isFinite(created) ? created : seenAt ? new Date(seenAt).getTime() : NaN;
  return Number.isFinite(base) ? base + MIN_REPLY_AGE_MINUTES * 60_000 : 0;
}
