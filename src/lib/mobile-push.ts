import { z } from "zod";
import { liveDb } from "@/lib/google-business/live-review-core";

/**
 * Push alerts for the phone app (docs/mobile-app-plan.md, phase 4).
 *
 * Phones register their Expo push token with the alerts they want; every alert is off until the client
 * turns it on. The Worker's cron calls runMobilePush: it finds new events, sends each one once per phone
 * through Expo's push service, then reads Expo's receipts and turns off phones that no longer accept them.
 * Alert text never includes the reviewer's name or words: it passes through Apple, Google and Expo.
 */

type Sql = ReturnType<typeof liveDb>;

export const expoTokenPattern = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,200}\]$/;

export const alertSettings = z
  .object({
    /** New Google reviews: off, 4–5★ only, or every rating. */
    newReviews: z.enum(["off", "high", "all"]).default("off"),
    /** An AI review reply is drafted and waiting for approval. */
    replies: z.boolean().default(false),
    /** AI Google posts are waiting for approval. */
    posts: z.boolean().default(false),
    /** A post couldn't go to Google. */
    failedPosts: z.boolean().default(false)
  })
  .strict();
export type AlertSettings = z.infer<typeof alertSettings>;
export const noAlerts: AlertSettings = { newReviews: "off", replies: false, posts: false, failedPosts: false };

/** Saved settings, read leniently: anything unknown or broken counts as off. */
export function readAlerts(value: unknown): AlertSettings {
  const parsed = alertSettings.safeParse(value ?? {});
  return parsed.success ? parsed.data : noAlerts;
}

export function anyAlertOn(alerts: AlertSettings) {
  return alerts.newReviews !== "off" || alerts.replies || alerts.posts || alerts.failedPosts;
}

/** The push tables arrive in a separate, approved migration (supabase/2026-12-18-mobile-push.sql). */
export const pushTablesMissing = (error: unknown) => (error as { code?: string })?.code === "42P01";

export class PushUnavailableError extends Error {
  constructor() {
    super("Alerts aren't set up on Tap Rater yet. Try again later.");
  }
}

async function customerId(sql: Sql, email: string) {
  const rows = await sql`SELECT id FROM customers WHERE lower(email)=${email.trim().toLowerCase()} AND account_status='active'`;
  return rows[0]?.id ? String(rows[0].id) : null;
}

/**
 * Saves this phone for the signed-in client. A token seen on another account moves to this one with
 * its alerts reset, so a phone that changes hands never gets the previous owner's alerts.
 */
export async function registerPushDevice(
  email: string,
  input: { token: string; platform: "ios" | "android"; appVersion?: string; alerts?: AlertSettings },
  sql: Sql = liveDb()
) {
  try {
    const owner = await customerId(sql, email);
    if (!owner) return null;
    const alerts = input.alerts ?? null;
    const rows = await sql`INSERT INTO customer_push_devices (customer_id,expo_token,platform,app_version,alerts)
      VALUES (${owner},${input.token},${input.platform},${input.appVersion ?? null},${JSON.stringify(alerts ?? noAlerts)}::jsonb)
      ON CONFLICT (expo_token) DO UPDATE SET
        platform=EXCLUDED.platform, app_version=EXCLUDED.app_version, last_seen_at=now(), disabled_at=NULL, disabled_reason=NULL,
        alerts=CASE WHEN customer_push_devices.customer_id<>EXCLUDED.customer_id THEN EXCLUDED.alerts
          WHEN ${alerts !== null} THEN EXCLUDED.alerts ELSE customer_push_devices.alerts END,
        alerts_since=CASE WHEN customer_push_devices.customer_id<>EXCLUDED.customer_id OR ${alerts !== null} THEN now() ELSE customer_push_devices.alerts_since END,
        version=customer_push_devices.version+1,
        customer_id=EXCLUDED.customer_id
      RETURNING alerts,version`;
    return { alerts: readAlerts(rows[0]?.alerts), version: Number(rows[0]?.version ?? 1) };
  } catch (error) {
    if (pushTablesMissing(error)) throw new PushUnavailableError();
    throw error;
  }
}

export async function getPushDevice(email: string, token: string, sql: Sql = liveDb()) {
  try {
    const rows = await sql`SELECT d.alerts,d.version FROM customer_push_devices d JOIN customers c ON c.id=d.customer_id
      WHERE d.expo_token=${token} AND lower(c.email)=${email.trim().toLowerCase()} AND d.disabled_at IS NULL`;
    return rows[0] ? { alerts: readAlerts(rows[0].alerts), version: Number(rows[0].version) } : null;
  } catch (error) {
    if (pushTablesMissing(error)) throw new PushUnavailableError();
    throw error;
  }
}

/** Forgets this phone for this client (sign-out, or notifications turned off). Another account's phone is never touched. */
export async function removePushDevice(email: string, token: string, sql: Sql = liveDb()) {
  try {
    const rows = await sql`DELETE FROM customer_push_devices d USING customers c
      WHERE d.customer_id=c.id AND d.expo_token=${token} AND lower(c.email)=${email.trim().toLowerCase()} RETURNING d.id`;
    return rows.length > 0;
  } catch (error) {
    if (pushTablesMissing(error)) return false;
    throw error;
  }
}

// ---------- Finding what to send ----------

export type PushEvent = {
  key: string;
  deviceId: string;
  token: string;
  title: string;
  body: string;
  data: { type: "review" | "reply" | "posts" | "failedPost"; businessId: string; id?: string };
};

const lookback = "2 days";
const starWords = ["ONE", "TWO", "THREE", "FOUR", "FIVE"];

/** Plain alert text. The location name is the client's own business; no reviewer details. */
export function alertText(kind: PushEvent["data"]["type"], name: string, extra: { stars?: number; count?: number } = {}) {
  switch (kind) {
    case "review":
      return { title: extra.stars ? `New ${extra.stars}★ review` : "New review", body: `${name} has a new Google review.` };
    case "reply":
      return { title: "A review reply is ready", body: `${name}: check it and approve it in Tap Rater.` };
    case "posts": {
      const count = extra.count ?? 1;
      return { title: count === 1 ? "A Google post is waiting" : `${count} Google posts are waiting`, body: `${name}: approve or skip in Tap Rater.` };
    }
    case "failedPost":
      return { title: "A post couldn't go to Google", body: `${name}: open Posts to see why.` };
  }
}

/** Every alert due now, one per phone and event, that hasn't been sent before. */
export async function findPushEvents(sql: Sql = liveDb()): Promise<PushEvent[]> {
  const devices = await sql`SELECT id,customer_id,expo_token,alerts,alerts_since FROM customer_push_devices WHERE disabled_at IS NULL`;
  const events: PushEvent[] = [];
  for (const device of devices) {
    const alerts = readAlerts(device.alerts);
    if (!anyAlertOn(alerts)) continue;
    const since = device.alerts_since;
    const base = { deviceId: String(device.id), token: String(device.expo_token) };

    if (alerts.newReviews !== "off") {
      const lowest = alerts.newReviews === "high" ? 4 : 1;
      const rows = await sql`SELECT r.id,r.business_id,b.business_name,array_position(${starWords}::text[],r.data->>'starRating') AS stars
        FROM google_live_reviews r JOIN google_review_links l ON l.business_id=r.business_id JOIN businesses b ON b.id=r.business_id
        WHERE b.customer_id=${device.customer_id} AND l.customer_id=b.customer_id AND l.enabled AND marketing_location_allowed(b.id)
          AND nullif(r.data->>'createTime','')::timestamptz > greatest(${since}::timestamptz, now()-${lookback}::interval)
          AND array_position(${starWords}::text[],r.data->>'starRating') >= ${lowest}
          AND NOT EXISTS (SELECT 1 FROM push_deliveries p WHERE p.device_id=${device.id} AND p.event_key='review:'||r.id)
        ORDER BY r.data->>'createTime' LIMIT 20`;
      for (const row of rows) {
        events.push({ ...base, key: `review:${row.id}`, ...alertText("review", String(row.business_name), { stars: Number(row.stars) }), data: { type: "review", businessId: String(row.business_id), id: String(row.id) } });
      }
    }

    if (alerts.replies) {
      const rows = await sql`SELECT r.id,r.business_id,b.business_name
        FROM google_live_reviews r JOIN google_review_links l ON l.business_id=r.business_id JOIN businesses b ON b.id=r.business_id
        WHERE b.customer_id=${device.customer_id} AND l.customer_id=b.customer_id AND l.enabled AND marketing_location_allowed(b.id)
          AND r.draft<>'' AND r.draft_generated_at > greatest(${since}::timestamptz, now()-${lookback}::interval)
          AND r.publish_state='idle' AND r.scheduled_at IS NULL AND NOT r.suspected_spam AND r.approved_version IS DISTINCT FROM r.version
          AND coalesce(r.data->'reviewReply'->>'comment','')=''
          AND NOT EXISTS (SELECT 1 FROM push_deliveries p WHERE p.device_id=${device.id} AND p.event_key='reply:'||r.id)
        ORDER BY r.draft_generated_at LIMIT 20`;
      for (const row of rows) {
        events.push({ ...base, key: `reply:${row.id}`, ...alertText("reply", String(row.business_name)), data: { type: "reply", businessId: String(row.business_id), id: String(row.id) } });
      }
    }

    if (alerts.posts) {
      // One alert per location for a new batch of AI drafts, not one per draft.
      const rows = await sql`SELECT p.business_id,b.business_name,array_agg(p.id ORDER BY p.created_at) AS ids
        FROM google_profile_posts p JOIN businesses b ON b.id=p.business_id
        WHERE b.customer_id=${device.customer_id} AND p.customer_id=b.customer_id AND marketing_location_allowed(b.id)
          AND p.status='review' AND p.created_at > greatest(${since}::timestamptz, now()-${lookback}::interval)
          AND NOT EXISTS (SELECT 1 FROM push_deliveries d WHERE d.device_id=${device.id} AND d.event_key='post:'||p.id)
        GROUP BY p.business_id,b.business_name LIMIT 20`;
      for (const row of rows) {
        const ids = (row.ids as unknown[]).map(String);
        events.push({ ...base, key: ids.map((id) => `post:${id}`).join(","), ...alertText("posts", String(row.business_name), { count: ids.length }), data: { type: "posts", businessId: String(row.business_id) } });
      }
    }

    if (alerts.failedPosts) {
      const rows = await sql`SELECT p.id,p.version,p.business_id,b.business_name
        FROM google_profile_posts p JOIN businesses b ON b.id=p.business_id
        WHERE b.customer_id=${device.customer_id} AND p.customer_id=b.customer_id AND marketing_location_allowed(b.id)
          AND p.status='failed' AND p.updated_at > greatest(${since}::timestamptz, now()-${lookback}::interval)
          AND NOT EXISTS (SELECT 1 FROM push_deliveries d WHERE d.device_id=${device.id} AND d.event_key='failed:'||p.id||':'||p.version)
        LIMIT 20`;
      for (const row of rows) {
        events.push({ ...base, key: `failed:${row.id}:${row.version}`, ...alertText("failedPost", String(row.business_name)), data: { type: "failedPost", businessId: String(row.business_id), id: String(row.id) } });
      }
    }
  }
  return events;
}

// ---------- Sending through Expo ----------

const expoSendUrl = "https://exp.host/--/api/v2/push/send";
const expoReceiptsUrl = "https://exp.host/--/api/v2/push/getReceipts";

type ExpoTicket = { status: "ok"; id: string } | { status: "error"; message?: string; details?: { error?: string } };
type ExpoReceipt = { status: "ok" } | { status: "error"; message?: string; details?: { error?: string } };

function expoHeaders() {
  const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  // Optional: set EXPO_ACCESS_TOKEN once "enhanced push security" is turned on in the Expo account.
  if (process.env.EXPO_ACCESS_TOKEN) headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
  return headers;
}

/** The Expo message for an event. */
export function expoMessage(event: PushEvent) {
  return { to: event.token, title: event.title, body: event.body, data: event.data, sound: "default", priority: "high" as const };
}

/** Sends up to 100 alerts per request and records every one, so none is sent twice. */
export async function sendPushEvents(events: PushEvent[], sql: Sql = liveDb(), fetchImpl: typeof fetch = fetch) {
  let sent = 0;
  let failed = 0;
  for (let start = 0; start < events.length; start += 100) {
    const batch = events.slice(start, start + 100);
    const response = await fetchImpl(expoSendUrl, { method: "POST", headers: expoHeaders(), body: JSON.stringify(batch.map(expoMessage)) });
    if (!response.ok) throw new Error(`Expo push HTTP ${response.status}`);
    const tickets = ((await response.json()) as { data?: ExpoTicket[] }).data ?? [];
    for (const [index, event] of batch.entries()) {
      const ticket = tickets[index];
      const ok = ticket?.status === "ok";
      const error = ok ? null : (ticket?.details?.error ?? ticket?.message ?? "No ticket").slice(0, 200);
      // A grouped post alert covers several posts: record each, so none of them is announced again.
      for (const key of event.key.split(",")) {
        await sql`INSERT INTO push_deliveries (event_key,device_id,ticket_id,status,error)
          VALUES (${key},${event.deviceId},${ok ? (ticket as { id: string }).id : null},${ok ? "sent" : "error"},${error})
          ON CONFLICT DO NOTHING`;
      }
      if (ok) sent += 1;
      else {
        failed += 1;
        if (error === "DeviceNotRegistered") await disableDevice(sql, event.deviceId, error);
      }
    }
  }
  return { sent, failed };
}

async function disableDevice(sql: Sql, deviceId: string, reason: string) {
  await sql`UPDATE customer_push_devices SET disabled_at=now(),disabled_reason=${reason} WHERE id=${deviceId} AND disabled_at IS NULL`;
}

/** Reads Expo's receipts for alerts sent at least 15 minutes ago; a phone that uninstalled the app is turned off. */
export async function checkPushReceipts(sql: Sql = liveDb(), fetchImpl: typeof fetch = fetch) {
  const rows = await sql`SELECT event_key,device_id,ticket_id FROM push_deliveries
    WHERE status='sent' AND ticket_id IS NOT NULL AND sent_at < now()-interval '15 minutes' AND sent_at > now()-interval '1 day'
    ORDER BY sent_at LIMIT 300`;
  if (!rows.length) return { checked: 0, disabled: 0 };
  const response = await fetchImpl(expoReceiptsUrl, { method: "POST", headers: expoHeaders(), body: JSON.stringify({ ids: rows.map((row) => row.ticket_id) }) });
  if (!response.ok) throw new Error(`Expo receipts HTTP ${response.status}`);
  const receipts = ((await response.json()) as { data?: Record<string, ExpoReceipt> }).data ?? {};
  let disabled = 0;
  for (const row of rows) {
    const receipt = receipts[String(row.ticket_id)];
    if (!receipt) continue;
    const error = receipt.status === "error" ? (receipt.details?.error ?? receipt.message ?? "error").slice(0, 200) : null;
    await sql`UPDATE push_deliveries SET status=${error ? "error" : "ok"},error=${error} WHERE event_key=${row.event_key} AND device_id=${row.device_id}`;
    if (error === "DeviceNotRegistered") {
      await disableDevice(sql, String(row.device_id), error);
      disabled += 1;
    }
  }
  return { checked: rows.length, disabled };
}

/** The cron step. Does nothing until the push tables exist. */
export async function runMobilePush(sql: Sql = liveDb(), fetchImpl: typeof fetch = fetch) {
  try {
    const events = await findPushEvents(sql);
    const sent = events.length ? await sendPushEvents(events, sql, fetchImpl) : { sent: 0, failed: 0 };
    const receipts = await checkPushReceipts(sql, fetchImpl);
    return { ready: true, ...sent, ...receipts };
  } catch (error) {
    if (pushTablesMissing(error)) return { ready: false, sent: 0, failed: 0, checked: 0, disabled: 0 };
    throw error;
  }
}
