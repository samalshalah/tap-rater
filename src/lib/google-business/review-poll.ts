/**
 * Minutes between routine Google review checks per location (GOOGLE_REVIEW_POLL_MINUTES, 15–120; 60 in production
 * since 2026-11-30). Instant review alerts refresh a location as soon as Google reports a new or changed review.
 */
export function reviewPollMinutes(env: Record<string, string | undefined> = process.env) {
  const n = Number(env.GOOGLE_REVIEW_POLL_MINUTES);
  return Number.isFinite(n) && n > 0 ? Math.min(120, Math.max(15, Math.round(n))) : 15;
}
