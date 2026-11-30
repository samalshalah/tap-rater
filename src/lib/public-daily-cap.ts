import { liveDb } from "./google-business/live-reviews";

type Sql = ReturnType<typeof liveDb>;

/** Daily limit for a paid public API; PUBLIC_GOOGLE_SEARCH_DAILY_LIMIT overrides the default of 500. */
export function dailyLimit(env: Record<string, string | undefined> = process.env) {
  const n = Number(env.PUBLIC_GOOGLE_SEARCH_DAILY_LIMIT);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 500;
}

/**
 * Counts one call for today (UTC) and says whether it is still within the daily limit.
 * If the counter can't be reached the call is allowed: the per-visitor rate limit still applies.
 */
export async function withinDailyCap(api: string, limit = dailyLimit(), sql?: Sql) {
  try {
    const db = sql ?? liveDb();
    const [row] = await db`INSERT INTO public_api_daily_usage (day, api, count) VALUES ((now() AT TIME ZONE 'utc')::date, ${api}, 1)
      ON CONFLICT (day, api) DO UPDATE SET count = public_api_daily_usage.count + 1 RETURNING count`;
    return Number(row?.count ?? 0) <= limit;
  } catch {
    console.warn("Daily API cap unavailable", { api });
    return true;
  }
}
