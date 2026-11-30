import { liveDb } from "./google-business/live-review-core";

/**
 * Paused tools (Heat Map, Google Profile, Listings, Reports, Issues) stay hidden from customers.
 * A customer account with `feature_preview` sees them so the owner can review upcoming work.
 * Paid scans and anything that writes to Google stay off until the feature switches are turned on,
 * except Google Posts the preview account schedules itself (to test the real round trip before release).
 */
export async function customerFeaturePreview(email: string, sql?: ReturnType<typeof liveDb>): Promise<boolean> {
  if (!email) return false;
  try {
    const db = sql ?? liveDb();
    const rows = await db`SELECT feature_preview FROM customers WHERE lower(email)=${email.toLowerCase()} AND account_status='active' LIMIT 1`;
    return rows[0]?.feature_preview === true;
  } catch {
    // Before the column exists (or if the database is unavailable) nobody gets the preview.
    return false;
  }
}

export { previewNotice } from "./feature-preview-copy";
