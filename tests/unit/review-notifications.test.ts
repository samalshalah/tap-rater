import { afterEach, describe, expect, it, vi } from "vitest";
import { handleReviewNotificationPush, parseReviewNotification, registerReviewNotifications, validPushToken } from "@/lib/google-business/review-notifications";
import { reviewPollMinutes } from "@/lib/google-business/review-poll";
import { createGoogleBusinessClient } from "@/lib/google-business/client";

const token = "a".repeat(32);
const push = (data: object, t = token) => new Request(`https://taprater.com/api/google/business-notifications?token=${t}`, { method: "POST", body: JSON.stringify({ message: { data: Buffer.from(JSON.stringify(data)).toString("base64"), messageId: "1" } }) });
afterEach(() => vi.unstubAllEnvs());

describe("instant review alerts", () => {
  it("reads Google's review alerts and ignores other notification types", () => {
    const body = (data: object) => ({ message: { data: Buffer.from(JSON.stringify(data)).toString("base64") } });
    expect(parseReviewNotification(body({ type: "NEW_REVIEW", review: "accounts/1/locations/22/reviews/abc" }))).toEqual({ type: "NEW_REVIEW", location: "accounts/1/locations/22" });
    expect(parseReviewNotification(body({ type: "UPDATED_REVIEW", location: "accounts/1/locations/22" }))).toEqual({ type: "UPDATED_REVIEW", location: "accounts/1/locations/22" });
    expect(parseReviewNotification(body({ type: "GOOGLE_UPDATE", location: "accounts/1/locations/22" }))).toBeNull();
    expect(parseReviewNotification(body({ type: "NEW_REVIEW", location: "../../etc" }))).toBeNull();
    expect(parseReviewNotification({ message: { data: "not-base64-json" } })).toBeNull();
  });

  it("rejects pushes without the secret token", async () => {
    vi.stubEnv("GOOGLE_PUBSUB_PUSH_TOKEN", token);
    expect(validPushToken(token)).toBe(true);
    expect(validPushToken("b".repeat(32))).toBe(false);
    expect(validPushToken(token, "short")).toBe(false);
    const sql = vi.fn();
    expect((await handleReviewNotificationPush(push({ type: "NEW_REVIEW", location: "accounts/1/locations/22" }, "wrong"), sql as never)).status).toBe(401);
    expect(sql).not.toHaveBeenCalled();
  });

  it("refreshes the matching location right away and queues its reply draft", async () => {
    vi.stubEnv("GOOGLE_PUBSUB_PUSH_TOKEN", token);
    const sql = vi.fn().mockResolvedValue([{ business_id: "b1" }]), sync = vi.fn().mockResolvedValue({ imported: 1 });
    const response = await handleReviewNotificationPush(push({ type: "NEW_REVIEW", review: "accounts/1/locations/22/reviews/abc" }), sql as never, sync);
    expect(response.status).toBe(204);
    const update = sql.mock.calls[0];
    expect(update[0].join("?")).toContain("SET maintenance_due_at=now(),draft_due_at=now()");
    expect(update.slice(1)).toContain("accounts/1/locations/22");
    expect(sync).toHaveBeenCalledWith({ kind: "admin" }, "b1", sql, expect.any(Function), true);
    // A failed immediate refresh still answers 204: the worker retries, and Pub/Sub must not redeliver forever.
    sync.mockRejectedValueOnce(new Error("quota"));
    expect((await handleReviewNotificationPush(push({ type: "UPDATED_REVIEW", location: "accounts/1/locations/22" }), sql as never, sync)).status).toBe(204);
  });

  it("checks the profile right away when Google says it edited it, without touching reviews", async () => {
    vi.stubEnv("GOOGLE_PUBSUB_PUSH_TOKEN", token);
    const sql = vi.fn().mockResolvedValue([{ business_id: "b1" }]), sync = vi.fn(), check = vi.fn().mockResolvedValue({ changes: 1 });
    const response = await handleReviewNotificationPush(push({ type: "GOOGLE_UPDATE", location_name: "locations/22" }), sql as never, sync, undefined, check);
    expect(response.status).toBe(204);
    expect(sql.mock.calls[0][0].join("?")).toContain("parent LIKE 'accounts/%/locations/' || ?");
    expect(sql.mock.calls[0].slice(1)).toEqual(["22"]);
    expect(check).toHaveBeenCalledWith("b1");
    expect(sync).not.toHaveBeenCalled();
    // A failed check still answers 204; the daily check is the backup.
    check.mockRejectedValueOnce(new Error("quota"));
    expect((await handleReviewNotificationPush(push({ type: "GOOGLE_UPDATE", location: "accounts/1/locations/22" }), sql as never, sync, undefined, check)).status).toBe(204);
  });

  it("registers every connected Google account once", async () => {
    const client = { updateNotificationSetting: vi.fn().mockResolvedValue({ name: "accounts/1/notificationSetting" }) };
    const sql = vi.fn().mockResolvedValue([{ owner: "o1", account: "accounts/1" }, { owner: "o2", account: "accounts/2" }]);
    const result = await registerReviewNotifications("projects/tap-rater/topics/reviews", sql as never, async () => client as never);
    expect(result).toMatchObject({ accounts: 2, registered: 2 });
    expect(client.updateNotificationSetting).toHaveBeenCalledWith("accounts/1", "projects/tap-rater/topics/reviews", ["NEW_REVIEW", "UPDATED_REVIEW", "GOOGLE_UPDATE"]);
    await expect(registerReviewNotifications("", sql as never)).rejects.toThrow(/GOOGLE_PUBSUB_TOPIC/);
  });

  it("reports Google's reason when the topic is in another Cloud project, without its raw message", async () => {
    const body = { error: { code: 400, message: "secret detail about accounts/1", status: "INVALID_ARGUMENT", details: [{ "@type": "type.googleapis.com/google.rpc.ErrorInfo", reason: "PUBSUB_TOPIC_NOT_IN_CALLER_PROJECT" }] } };
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 400 }));
    const client = createGoogleBusinessClient("token", fetcher as never);
    const sql = vi.fn().mockResolvedValue([{ owner: "o1", account: "accounts/1" }]);
    const result = await registerReviewNotifications("projects/taprater-review-replies/topics/tap-rater-reviews", sql as never, async () => client);
    expect(result.registered).toBe(0);
    expect(result.results[0].error).toMatch(/^PUBSUB_TOPIC_NOT_IN_CALLER_PROJECT: /);
    expect(result.results[0].error).not.toContain("secret detail");
    const [url, init] = fetcher.mock.calls[0];
    expect(String(url)).toBe("https://mybusinessnotifications.googleapis.com/v1/accounts/1/notificationSetting?updateMask=pubsubTopic%2CnotificationTypes");
    expect(init.method).toBe("PATCH");
  });

  it("keeps routine checks between 15 and 120 minutes", () => {
    expect(reviewPollMinutes({})).toBe(15);
    expect(reviewPollMinutes({ GOOGLE_REVIEW_POLL_MINUTES: "60" })).toBe(60);
    expect(reviewPollMinutes({ GOOGLE_REVIEW_POLL_MINUTES: "5" })).toBe(15);
    expect(reviewPollMinutes({ GOOGLE_REVIEW_POLL_MINUTES: "500" })).toBe(120);
  });
});

import { resetGoogleKeyCache, verifyGoogleIdToken } from "@/lib/google-business/google-oidc";
import { authorizedPush } from "@/lib/google-business/review-notifications";
describe("Google-signed push authentication", () => {
  const b64 = (v: object | Uint8Array) => Buffer.from(v instanceof Uint8Array ? v : JSON.stringify(v)).toString("base64url");
  async function signer() {
    const pair = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
    const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" };
    const sign = async (payload: object, kid = "k1") => { const head = b64({ alg: "RS256", kid, typ: "JWT" }), body = b64(payload); const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, new TextEncoder().encode(`${head}.${body}`))); return `${head}.${body}.${b64(sig)}`; };
    const fetcher = vi.fn(async () => Response.json({ keys: [jwk] }));
    return { sign, fetcher };
  }
  const now = Date.parse("2026-11-28T20:00:00Z"), s = Math.floor(now / 1000);
  const expected = { audience: "https://taprater.com/api/google/business-notifications", email: "tap-rater-review-alerts@taprater-review-replies.iam.gserviceaccount.com" };
  const good = { iss: "https://accounts.google.com", aud: expected.audience, email: expected.email, email_verified: true, iat: s - 10, exp: s + 3000 };

  it("accepts only Google-signed tokens for our endpoint and service account", async () => {
    resetGoogleKeyCache();
    const { sign, fetcher } = await signer();
    expect(await verifyGoogleIdToken(await sign(good), expected, fetcher as never, now)).toBe(true);
    expect(await verifyGoogleIdToken(await sign({ ...good, email: "someone@evil.example" }), expected, fetcher as never, now)).toBe(false);
    expect(await verifyGoogleIdToken(await sign({ ...good, aud: "https://evil.example/hook" }), expected, fetcher as never, now)).toBe(false);
    expect(await verifyGoogleIdToken(await sign({ ...good, exp: s - 3600 }), expected, fetcher as never, now)).toBe(false);
    expect(await verifyGoogleIdToken(await sign(good, "unknown-key"), expected, fetcher as never, now)).toBe(false);
    const forged = (await sign(good)).split(".").slice(0, 2).join(".") + "." + b64(new Uint8Array(256));
    expect(await verifyGoogleIdToken(forged, expected, fetcher as never, now)).toBe(false);
  });

  it("lets the push endpoint use the signed token instead of a secret link", async () => {
    resetGoogleKeyCache();
    const { sign, fetcher } = await signer();
    const env = { GOOGLE_PUBSUB_PUSH_SERVICE_ACCOUNT: expected.email };
    const live = { ...good, iat: Math.floor(Date.now() / 1000) - 5, exp: Math.floor(Date.now() / 1000) + 3000 };
    const signed = new Request(expected.audience, { method: "POST", headers: { authorization: `Bearer ${await sign(live)}` } });
    expect(await authorizedPush(signed, env, fetcher as never)).toBe(true);
    expect(await authorizedPush(new Request(expected.audience, { method: "POST" }), env, fetcher as never)).toBe(false);
  });
});
