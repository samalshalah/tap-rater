import { afterEach, describe, expect, it, vi } from "vitest";
import { handleReviewNotificationPush, parseReviewNotification, registerReviewNotifications, validPushToken } from "@/lib/google-business/review-notifications";
import { reviewPollMinutes } from "@/lib/google-business/review-poll";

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

  it("registers every connected Google account once", async () => {
    const client = { updateNotificationSetting: vi.fn().mockResolvedValue({ name: "accounts/1/notificationSetting" }) };
    const sql = vi.fn().mockResolvedValue([{ owner: "o1", account: "accounts/1" }, { owner: "o2", account: "accounts/2" }]);
    const result = await registerReviewNotifications("projects/tap-rater/topics/reviews", sql as never, async () => client as never);
    expect(result).toMatchObject({ accounts: 2, registered: 2 });
    expect(client.updateNotificationSetting).toHaveBeenCalledWith("accounts/1", "projects/tap-rater/topics/reviews", ["NEW_REVIEW", "UPDATED_REVIEW"]);
    await expect(registerReviewNotifications("", sql as never)).rejects.toThrow(/GOOGLE_PUBSUB_TOPIC/);
  });

  it("keeps routine checks between 15 and 120 minutes", () => {
    expect(reviewPollMinutes({})).toBe(15);
    expect(reviewPollMinutes({ GOOGLE_REVIEW_POLL_MINUTES: "60" })).toBe(60);
    expect(reviewPollMinutes({ GOOGLE_REVIEW_POLL_MINUTES: "5" })).toBe(15);
    expect(reviewPollMinutes({ GOOGLE_REVIEW_POLL_MINUTES: "500" })).toBe(120);
  });
});
