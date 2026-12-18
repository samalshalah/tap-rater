import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ active: vi.fn(), register: vi.fn(), get: vi.fn(), remove: vi.fn(), run: vi.fn() }));

vi.mock("@/lib/customer-auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/customer-auth")>()),
  isActiveCustomerSession: m.active
}));
vi.mock("@/lib/mobile-push", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/mobile-push")>()),
  registerPushDevice: m.register,
  getPushDevice: m.get,
  removePushDevice: m.remove,
  runMobilePush: m.run
}));

import { createCustomerMobileToken } from "@/lib/customer-auth";
import { PushUnavailableError } from "@/lib/mobile-push";
import * as push from "@/app/api/mobile/v1/push/route";
import * as session from "@/app/api/mobile/v1/session/route";
import * as internal from "@/app/api/internal/mobile-push/route";

const phone = "ExponentPushToken[abcdefghijklmnop]";
let token = "";

function call(path: string, method: string, body?: unknown, headers: Record<string, string> = {}, auth: string | null = token) {
  return new Request(`https://taprater.com/api/mobile/v1${path}`, {
    method,
    headers: { "content-type": "application/json", ...(auth ? { authorization: `Bearer ${auth}` } : {}), ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  process.env.CUSTOMER_SESSION_SECRET = "customer-secret-for-tests";
  process.env.ADMIN_SESSION_SECRET = "admin-secret-for-tests";
  token = createCustomerMobileToken("owner@example.com");
  m.active.mockResolvedValue(true);
});

afterEach(() => {
  delete process.env.CUSTOMER_SESSION_SECRET;
  delete process.env.ADMIN_SESSION_SECRET;
});

describe("phone alert settings", () => {
  it("registers this phone for the signed-in client", async () => {
    m.register.mockResolvedValue({ alerts: { newReviews: "off", replies: false, posts: false, failedPosts: false }, version: 1 });
    const response = await push.PUT(call("/push", "PUT", { token: phone, platform: "ios", appVersion: "1.0.0" }));
    expect(response.status).toBe(200);
    expect(m.register).toHaveBeenCalledWith("owner@example.com", { token: phone, platform: "ios", appVersion: "1.0.0" });
  });

  it("saves alert choices", async () => {
    m.register.mockResolvedValue({ alerts: { newReviews: "high", replies: true, posts: false, failedPosts: false }, version: 2 });
    const alerts = { newReviews: "high", replies: true, posts: false, failedPosts: false };
    expect((await push.PUT(call("/push", "PUT", { token: phone, platform: "android", alerts }))).status).toBe(200);
    expect(m.register.mock.calls[0][1].alerts).toEqual(alerts);
  });

  it("refuses a bad token, unknown alerts or no sign-in", async () => {
    expect((await push.PUT(call("/push", "PUT", { token: "not-a-token", platform: "ios" }))).status).toBe(400);
    expect((await push.PUT(call("/push", "PUT", { token: phone, platform: "ios", alerts: { everything: true } }))).status).toBe(400);
    expect((await push.PUT(call("/push", "PUT", { token: phone, platform: "ios" }, {}, null))).status).toBe(401);
    expect(m.register).not.toHaveBeenCalled();
  });

  it("says alerts aren't set up before the tables exist", async () => {
    m.register.mockRejectedValue(new PushUnavailableError());
    const response = await push.PUT(call("/push", "PUT", { token: phone, platform: "ios" }));
    expect(response.status).toBe(503);
    expect((await response.json()).code).toBe("PUSH_UNAVAILABLE");
  });

  it("reads settings with the token in a header, defaulting to all off", async () => {
    m.get.mockResolvedValue(null);
    const response = await push.GET(call("/push", "GET", undefined, { "x-push-token": phone }));
    expect(await response.json()).toEqual({ alerts: { newReviews: "off", replies: false, posts: false, failedPosts: false }, version: 0 });
    expect(m.get).toHaveBeenCalledWith("owner@example.com", phone);
  });

  it("forgets the phone on sign-out when the app sends its push token", async () => {
    m.remove.mockResolvedValue(true);
    expect((await session.DELETE(call("/session", "DELETE", { pushToken: phone }))).status).toBe(200);
    expect(m.remove).toHaveBeenCalledWith("owner@example.com", phone);
    m.remove.mockClear();
    expect((await session.DELETE(call("/session", "DELETE"))).status).toBe(200);
    expect(m.remove).not.toHaveBeenCalled();
  });
});

describe("cron route", () => {
  it("needs the internal secret", async () => {
    m.run.mockResolvedValue({ ready: true, sent: 0 });
    expect((await internal.POST(new Request("https://taprater.com/api/internal/mobile-push", { method: "POST" }))).status).toBe(401);
    expect((await internal.POST(new Request("https://taprater.com/api/internal/mobile-push", { method: "POST", headers: { "x-internal-secret": "wrong-secret-for-tests" } }))).status).toBe(401);
    const ok = await internal.POST(new Request("https://taprater.com/api/internal/mobile-push", { method: "POST", headers: { "x-internal-secret": "admin-secret-for-tests" } }));
    expect(ok.status).toBe(200);
    expect(m.run).toHaveBeenCalledTimes(1);
  });
});
