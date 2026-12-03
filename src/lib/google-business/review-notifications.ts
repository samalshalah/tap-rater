import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { clientFor, liveDb } from "./live-review-core";
import { syncLiveReviews } from "./live-review-workspaces";
import { verifyGoogleIdToken } from "./google-oidc";
import { alertNotificationTypes, reviewNotificationTypes } from "./review-alert-registration";

/**
 * Instant review alerts. Google Business Profile publishes NEW_REVIEW / UPDATED_REVIEW messages to a Pub/Sub
 * topic; a push subscription sends them here. We refresh that one location right away and queue its reply draft.
 * The regular polling stays as a fallback, so a missed message only delays a review, never loses it.
 */
export { reviewNotificationTypes };

const pushBody = z.object({ message: z.object({ data: z.string().max(20_000), messageId: z.string().optional() }) });
const notification = z.object({ type: z.string().optional(), notificationType: z.string().optional(), location: z.string().optional(), locationName: z.string().optional(), location_name: z.string().optional(), review: z.string().optional() }).passthrough();

/** Returns the Google location ("accounts/A/locations/L") a review alert is about, or null if it isn't a review alert. */
export function parseReviewNotification(raw: unknown): { type: string; location: string } | null {
  const parsed = parseNotification(raw);
  return parsed && parsed.location.startsWith("accounts/") && (reviewNotificationTypes as readonly string[]).includes(parsed.type) ? parsed : null;
}

/** Any alert we listen for (reviews, and Google's own profile edits). The location may come as "locations/L" alone. */
export function parseNotification(raw: unknown): { type: string; location: string } | null {
  const body = pushBody.safeParse(raw); if (!body.success) return null;
  let decoded: unknown;
  try { decoded = JSON.parse(Buffer.from(body.data.message.data, "base64").toString("utf8")); } catch { return null; }
  const data = notification.safeParse(decoded); if (!data.success) return null;
  const type = data.data.type || data.data.notificationType || "";
  if (!(alertNotificationTypes as readonly string[]).includes(type)) return null;
  const fromReview = data.data.review?.match(/^(accounts\/[A-Za-z0-9_-]+\/locations\/[A-Za-z0-9_-]+)\/reviews\//)?.[1];
  const location = fromReview || data.data.location || data.data.locationName || data.data.location_name || "";
  return /^(accounts\/[A-Za-z0-9_-]+\/)?locations\/[A-Za-z0-9_-]+$/.test(location) ? { type, location } : null;
}

export function validPushToken(given: string | null, expected = process.env.GOOGLE_PUBSUB_PUSH_TOKEN || "") {
  if (!expected || expected.length < 24 || !given) return false;
  const a = Buffer.from(given), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const pushAudience = (env: Record<string, string | undefined> = process.env) => env.GOOGLE_PUBSUB_PUSH_AUDIENCE || "https://taprater.com/api/google/business-notifications";

/** Authenticated push: Google-signed ID token from our push service account (preferred), or the legacy secret token. */
export async function authorizedPush(request: Request, env: Record<string, string | undefined> = process.env, fetcher: typeof fetch = fetch) {
  const email = env.GOOGLE_PUBSUB_PUSH_SERVICE_ACCOUNT || "";
  const bearer = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (email && bearer && await verifyGoogleIdToken(bearer, { audience: pushAudience(env), email }, fetcher)) return true;
  return validPushToken(new URL(request.url).searchParams.get("token"), env.GOOGLE_PUBSUB_PUSH_TOKEN || "");
}

/** Pub/Sub push endpoint. Always 204 for accepted or irrelevant messages so Pub/Sub doesn't retry them. */
export async function handleReviewNotificationPush(request: Request, sql = liveDb(), sync = syncLiveReviews, authorize = authorizedPush, checkProfile?: (businessId: string) => Promise<unknown>) {
  if (!await authorize(request)) return new Response(null, { status: 401 });
  const parsed = parseNotification(await request.json().catch(() => null));
  if (!parsed) return new Response(null, { status: 204 });
  if (parsed.type === "GOOGLE_UPDATE") {
    // Google edited this profile itself: compare right away so the owner sees what changed.
    const id = parsed.location.split("/").slice(-1)[0];
    const links = await sql`SELECT business_id FROM google_review_links WHERE enabled AND parent LIKE 'accounts/%/locations/' || ${id}`;
    const check = checkProfile || (async (businessId: string) => (await import("./profile-change-watch")).checkGoogleUpdates(businessId, sql));
    for (const link of links.slice(0, 3)) { try { await check(String(link.business_id)); } catch { /* The daily check catches it. */ } }
    return new Response(null, { status: 204 });
  }
  if (!parsed.location.startsWith("accounts/") || !(reviewNotificationTypes as readonly string[]).includes(parsed.type)) return new Response(null, { status: 204 });
  const links = await sql`UPDATE google_review_links SET maintenance_due_at=now(),draft_due_at=now()
    WHERE parent=${parsed.location} AND enabled RETURNING business_id`;
  for (const link of links.slice(0, 3)) {
    try { await sync({ kind: "admin" }, String(link.business_id), sql, clientFor, true); }
    catch { /* The worker picks it up on its next run (it is already marked due). */ }
  }
  return new Response(null, { status: 204 });
}

/** One-time (and repeatable) setup: send review alerts for every connected Google account to our topic. */
export async function registerReviewNotifications(topic = process.env.GOOGLE_PUBSUB_TOPIC || "", sql = liveDb(), makeClient = clientFor) {
  if (!topic) throw new Error("Set GOOGLE_PUBSUB_TOPIC (projects/PROJECT/topics/TOPIC) first.");
  const accounts = await sql`SELECT DISTINCT l.owner, split_part(l.parent,'/locations/',1) AS account FROM google_review_links l WHERE l.enabled AND l.parent LIKE 'accounts/%/locations/%'`;
  const results: { account: string; ok: boolean; error?: string }[] = [];
  for (const row of accounts) {
    try { await (await makeClient(String(row.owner))).updateNotificationSetting(String(row.account), topic, [...alertNotificationTypes]); results.push({ account: String(row.account), ok: true }); }
    catch (error) {
      const reason = error && typeof error === "object" && "reason" in error && typeof error.reason === "string" ? error.reason : "";
      results.push({ account: String(row.account), ok: false, error: (reason ? reason + ": " : "") + (error instanceof Error ? error.message : "Failed") });
    }
  }
  return { accounts: results.length, registered: results.filter((r) => r.ok).length, results };
}
