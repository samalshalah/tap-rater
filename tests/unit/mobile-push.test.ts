import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { alertText, checkPushReceipts, readAlerts, runMobilePush, sendPushEvents, type PushEvent } from "@/lib/mobile-push";

type Query = { text: string; values: unknown[] };

/** A stand-in for the Neon sql tag: records each query and answers from the handler. */
function fakeSql(handler: (query: Query) => unknown[] | Promise<unknown[]> = () => []) {
  const queries: Query[] = [];
  const sql = ((strings: TemplateStringsArray, ...values: unknown[]) => {
    const query = { text: strings.join("?"), values };
    queries.push(query);
    return Promise.resolve(handler(query));
  }) as unknown as Parameters<typeof sendPushEvents>[1];
  return { sql, queries };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const event = (change: Partial<PushEvent> = {}): PushEvent => ({
  key: "review:r1",
  deviceId: "d1",
  token: "ExponentPushToken[abcdefghijklmnop]",
  title: "New 5★ review",
  body: "Joe's Auto has a new Google review.",
  data: { type: "review", businessId: "b1", id: "r1" },
  ...change
});

describe("alert settings", () => {
  it("are all off unless turned on, and broken values count as off", () => {
    expect(readAlerts(undefined)).toEqual({ newReviews: "off", replies: false, posts: false, failedPosts: false });
    expect(readAlerts({ replies: true })).toEqual({ newReviews: "off", replies: true, posts: false, failedPosts: false });
    expect(readAlerts({ newReviews: "loud" })).toEqual({ newReviews: "off", replies: false, posts: false, failedPosts: false });
  });
});

describe("alert text", () => {
  it("names the business and the stars, never the reviewer", () => {
    expect(alertText("review", "Joe's Auto", { stars: 5 })).toEqual({ title: "New 5★ review", body: "Joe's Auto has a new Google review." });
    expect(alertText("posts", "Joe's Auto", { count: 3 }).title).toBe("3 Google posts are waiting");
    expect(alertText("posts", "Joe's Auto", { count: 1 }).title).toBe("A Google post is waiting");
  });
});

describe("sending", () => {
  beforeEach(() => {
    delete process.env.EXPO_ACCESS_TOKEN;
  });
  afterEach(() => {
    delete process.env.EXPO_ACCESS_TOKEN;
  });

  it("sends through Expo and records every event once, including each post in a grouped alert", async () => {
    const { sql, queries } = fakeSql();
    const fetchImpl = vi.fn(async () => json({ data: [{ status: "ok", id: "t1" }, { status: "ok", id: "t2" }] }));
    const result = await sendPushEvents([event(), event({ key: "post:p1,post:p2", data: { type: "posts", businessId: "b1" } })], sql, fetchImpl as unknown as typeof fetch);
    expect(result).toEqual({ sent: 2, failed: 0 });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://exp.host/--/api/v2/push/send");
    const messages = JSON.parse(String(init.body));
    expect(messages[0]).toMatchObject({ to: "ExponentPushToken[abcdefghijklmnop]", title: "New 5★ review", data: { type: "review", businessId: "b1", id: "r1" } });
    const recorded = queries.filter((query) => query.text.includes("INSERT INTO push_deliveries")).map((query) => query.values[0]);
    expect(recorded).toEqual(["review:r1", "post:p1", "post:p2"]);
  });

  it("turns off a phone that uninstalled the app", async () => {
    const { sql, queries } = fakeSql();
    const fetchImpl = async () => json({ data: [{ status: "error", message: "gone", details: { error: "DeviceNotRegistered" } }] });
    expect(await sendPushEvents([event()], sql, fetchImpl as unknown as typeof fetch)).toEqual({ sent: 0, failed: 1 });
    expect(queries.some((query) => query.text.includes("UPDATE customer_push_devices SET disabled_at=now()"))).toBe(true);
  });

  it("stops when Expo is down, so nothing is marked as sent", async () => {
    const { sql, queries } = fakeSql();
    await expect(sendPushEvents([event()], sql, (async () => json({}, 503)) as unknown as typeof fetch)).rejects.toThrow("Expo push HTTP 503");
    expect(queries).toHaveLength(0);
  });

  it("uses the Expo access token only when one is set", async () => {
    process.env.EXPO_ACCESS_TOKEN = "expo-secret";
    const { sql } = fakeSql();
    const fetchImpl = vi.fn(async () => json({ data: [{ status: "ok", id: "t1" }] }));
    await sendPushEvents([event()], sql, fetchImpl as unknown as typeof fetch);
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer expo-secret");
  });
});

describe("receipts", () => {
  it("marks receipts and turns off phones Expo says are gone", async () => {
    const { sql, queries } = fakeSql((query) =>
      query.text.includes("SELECT event_key")
        ? [
            { event_key: "review:r1", device_id: "d1", ticket_id: "t1" },
            { event_key: "review:r2", device_id: "d2", ticket_id: "t2" }
          ]
        : []
    );
    const fetchImpl = async () => json({ data: { t1: { status: "ok" }, t2: { status: "error", details: { error: "DeviceNotRegistered" } } } });
    expect(await checkPushReceipts(sql, fetchImpl as unknown as typeof fetch)).toEqual({ checked: 2, disabled: 1 });
    expect(queries.filter((query) => query.text.includes("UPDATE push_deliveries")).map((query) => query.values[0])).toEqual(["ok", "error"]);
  });
});

describe("cron step", () => {
  it("does nothing until the push tables exist", async () => {
    const { sql } = fakeSql(() => {
      throw Object.assign(new Error("relation does not exist"), { code: "42P01" });
    });
    const fetchImpl = vi.fn();
    expect(await runMobilePush(sql, fetchImpl as unknown as typeof fetch)).toEqual({ ready: false, sent: 0, failed: 0, checked: 0, disabled: 0 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("sends nothing when no phone has an alert on", async () => {
    const { sql } = fakeSql((query) =>
      query.text.includes("FROM customer_push_devices WHERE disabled_at IS NULL")
        ? [{ id: "d1", customer_id: "c1", expo_token: "ExponentPushToken[abcdefghijklmnop]", alerts: {}, alerts_since: "2026-12-18T00:00:00Z" }]
        : []
    );
    const fetchImpl = vi.fn();
    expect(await runMobilePush(sql, fetchImpl as unknown as typeof fetch)).toMatchObject({ ready: true, sent: 0 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
