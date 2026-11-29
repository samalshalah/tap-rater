/**
 * Minutes between routine Google review checks per location. Stays 15 until instant review alerts are proven;
 * then GOOGLE_REVIEW_POLL_MINUTES can be raised (max 120) to cut Google requests. Alerts still refresh instantly.
 */
export function reviewPollMinutes(env: Record<string, string | undefined> = process.env) {
  const n = Number(env.GOOGLE_REVIEW_POLL_MINUTES);
  return Number.isFinite(n) && n > 0 ? Math.min(120, Math.max(15, Math.round(n))) : 15;
}
