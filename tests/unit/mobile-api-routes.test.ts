import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  active: vi.fn(),
  rateLimit: vi.fn(),
  record: vi.fn(),
  loginRecord: vi.fn(),
  verifyPassword: vi.fn(),
  marketing: vi.fn(),
  preview: vi.fn(),
  approve: vi.fn(),
  publish: vi.fn(),
  listWorkspaces: vi.fn(),
  mutatePost: vi.fn(),
  listPosts: vi.fn(),
  portal: vi.fn(),
  device: vi.fn(),
  activate: vi.fn(),
  needsAll: vi.fn()
}));

vi.mock("@/lib/customer-auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/customer-auth")>()),
  isActiveCustomerSession: m.active
}));
vi.mock("@/lib/auth-rate-limit", () => ({ checkLoginRateLimit: m.rateLimit, recordLoginAttempt: m.record }));
vi.mock("@/lib/customer-account", () => ({ getCustomerPasswordLoginRecord: m.loginRecord, verifyCustomerPassword: m.verifyPassword }));
vi.mock("@/lib/customer-marketing-access", () => ({ hasCustomerMarketingAccess: m.marketing }));
vi.mock("@/lib/feature-preview", () => ({ customerFeaturePreview: m.preview }));
vi.mock("@/lib/business-optimization-feature", () => ({ googleProfileEnabled: false, optimizationPausedMessage: "Paused." }));
vi.mock("@/lib/google-business/live-reviews", () => ({
  approveLiveDraft: m.approve,
  publishLiveReply: m.publish,
  listLiveWorkspaces: m.listWorkspaces,
  livePublishingEnabled: () => true,
  cancelScheduledReply: vi.fn(),
  flagLiveReview: vi.fn(),
  generateLiveReply: vi.fn(),
  liveReviewPage: vi.fn(),
  saveLiveDraft: vi.fn(),
  suggestLiveReply: vi.fn()
}));
vi.mock("@/lib/google-business/profile-posts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/google-business/profile-posts")>()),
  listPosts: m.listPosts,
  mutatePost: m.mutatePost
}));
vi.mock("@/lib/customer-portal", () => ({ getCustomerPortal: m.portal }));
vi.mock("@/lib/device-repository", () => ({ getDeviceByCode: m.device }));
vi.mock("@/lib/device-activation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/device-activation")>()),
  activateDevice: m.activate
}));
vi.mock("@/lib/needs-you", () => ({ needsYou: vi.fn(), needsYouAll: m.needsAll }));

import { createCustomerMobileToken, createCustomerSessionValue, parseCustomerMobileToken } from "@/lib/customer-auth";
import * as session from "@/app/api/mobile/v1/session/route";
import * as refresh from "@/app/api/mobile/v1/session/refresh/route";
import * as config from "@/app/api/mobile/v1/config/route";
import * as needs from "@/app/api/mobile/v1/needs/route";
import * as reviews from "@/app/api/mobile/v1/reviews/route";
import * as posts from "@/app/api/mobile/v1/posts/route";
import * as stands from "@/app/api/mobile/v1/stands/route";
import * as standAssignment from "@/app/api/mobile/v1/stands/[id]/route";
import * as lookup from "@/app/api/mobile/v1/stands/lookup/route";
import * as activate from "@/app/api/mobile/v1/stands/activate/route";

const base = "https://taprater.com/api/mobile/v1";
const location = "11111111-1111-4111-8111-111111111111";
const review = "22222222-2222-4222-8222-222222222222";
let token = "";

/** A request as the app sends it: bearer token, JSON, and no browser Origin header. */
function call(path: string, init: { method?: string; body?: unknown; auth?: string | null } = {}) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  const auth = init.auth === undefined ? token : init.auth;
  if (auth) headers.authorization = `Bearer ${auth}`;
  return new Request(`${base}${path}`, {
    method: init.method ?? "GET",
    headers,
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) })
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  process.env.CUSTOMER_SESSION_SECRET = "customer-secret-for-tests";
  process.env.ADMIN_SESSION_SECRET = "admin-secret-for-tests";
  token = createCustomerMobileToken("owner@example.com");
  m.active.mockResolvedValue(true);
  m.marketing.mockResolvedValue(true);
  m.preview.mockResolvedValue(true);
  m.rateLimit.mockResolvedValue({ limited: false, context: { configured: true } });
  m.portal.mockResolvedValue({ customer: { name: "Owner Name" }, businesses: [], stands: [], devices: [] });
});

afterEach(() => {
  delete process.env.CUSTOMER_SESSION_SECRET;
  delete process.env.ADMIN_SESSION_SECRET;
});

describe("mobile sign-in", () => {
  const login = (body: unknown) => session.POST(call("/session", { method: "POST", body, auth: null }));

  it("returns a phone token, not a cookie", async () => {
    m.loginRecord.mockResolvedValue({ configured: true, customer: { email: "owner@example.com", passwordHash: "hash", accountStatus: "active" } });
    m.verifyPassword.mockReturnValue(true);
    const response = await login({ email: "Owner@Example.com", password: "secret" });
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toBeNull();
    const body = await response.json();
    expect(parseCustomerMobileToken(body.token)?.email).toBe("owner@example.com");
    expect(m.record).toHaveBeenCalledWith({ configured: true }, true);
  });

  it("uses the website's rate limit and records a wrong password", async () => {
    m.loginRecord.mockResolvedValue({ configured: true, customer: { email: "owner@example.com", passwordHash: "hash", accountStatus: "active" } });
    m.verifyPassword.mockReturnValue(false);
    expect((await login({ email: "owner@example.com", password: "wrong" })).status).toBe(401);
    expect(m.record).toHaveBeenCalledWith({ configured: true }, false);
    expect(m.rateLimit).toHaveBeenCalledWith(expect.objectContaining({ identifier: "owner@example.com", scope: "customer" }));
    m.rateLimit.mockResolvedValue({ limited: true, context: {} });
    expect((await login({ email: "owner@example.com", password: "wrong" })).status).toBe(429);
  });

  it("refuses accounts that aren't active", async () => {
    m.verifyPassword.mockReturnValue(true);
    for (const accountStatus of ["pending_activation", "disabled"]) {
      m.loginRecord.mockResolvedValue({ configured: true, customer: { email: "owner@example.com", passwordHash: "hash", accountStatus } });
      expect((await login({ email: "owner@example.com", password: "secret" })).status).toBe(403);
    }
  });

  it("rejects a bad body", async () => {
    expect((await login({ email: "not-an-email", password: "x" })).status).toBe(400);
    expect(m.loginRecord).not.toHaveBeenCalled();
  });

  it("refreshes only a valid token", async () => {
    const response = await refresh.POST(call("/session/refresh", { method: "POST" }));
    expect(response.status).toBe(200);
    expect(parseCustomerMobileToken((await response.json()).token)?.email).toBe("owner@example.com");
    m.active.mockResolvedValue(false);
    expect((await refresh.POST(call("/session/refresh", { method: "POST" }))).status).toBe(401);
  });
});

describe("mobile routes need the phone token", () => {
  it("refuses no token and the website cookie used as a token", async () => {
    for (const auth of [null, createCustomerSessionValue("owner@example.com")]) {
      expect((await needs.GET(call("/needs", { auth }))).status).toBe(401);
      expect((await reviews.POST(call("/reviews", { method: "POST", auth, body: { action: "approve", id: review, version: 1 } }))).status).toBe(401);
      expect((await stands.GET(call("/stands", { auth }))).status).toBe(401);
    }
    expect(m.approve).not.toHaveBeenCalled();
  });

  it("serves the app config without sign-in", async () => {
    expect(await (await config.GET()).json()).toEqual({ apiVersion: 1, minAppVersion: "1.0.0" });
  });
});

describe("mobile reviews", () => {
  it("approves a reply for the token's account without a browser Origin header", async () => {
    m.approve.mockResolvedValue({ approved: true });
    const response = await reviews.POST(call("/reviews", { method: "POST", body: { action: "approve", id: review, version: 3 } }));
    expect(response.status).toBe(200);
    expect(m.approve).toHaveBeenCalledWith({ kind: "customer", email: "owner@example.com" }, review, 3);
  });

  it("only allows the client reply actions", async () => {
    for (const body of [
      { action: "settings", settings: {} },
      { action: "bind", businessId: location, account: "accounts/1", location: "locations/1", confirmAssignment: true },
      { action: "sync", businessId: location },
      { action: "approve", id: review, version: 1, extra: true },
      { action: "publish", id: review, version: 1 }
    ]) {
      expect((await reviews.POST(call("/reviews", { method: "POST", body }))).status).toBe(400);
    }
    expect(m.publish).not.toHaveBeenCalled();
  });

  it("needs the Reviews package", async () => {
    m.marketing.mockResolvedValue(false);
    const response = await reviews.GET(call("/reviews"));
    expect(response.status).toBe(403);
    expect((await response.json()).code).toBe("REVIEWS_PACKAGE_REQUIRED");
    expect(m.listWorkspaces).not.toHaveBeenCalled();
  });
});

describe("mobile posts and Needs you", () => {
  it("follows the Google posts release and feature preview", async () => {
    m.preview.mockResolvedValue(false);
    expect((await posts.GET(call(`/posts?businessId=${location}`))).status).toBe(410);
    expect(await (await needs.GET(call("/needs"))).json()).toEqual({ available: false });
    expect(m.listPosts).not.toHaveBeenCalled();
    expect(m.needsAll).not.toHaveBeenCalled();
  });

  it("approves an AI post draft", async () => {
    m.mutatePost.mockResolvedValue({ approved: true });
    const body = { action: "approvePost", businessId: location, id: review, version: 2 };
    expect((await posts.POST(call("/posts", { method: "POST", body }))).status).toBe(200);
    expect(m.mutatePost).toHaveBeenCalledWith({ kind: "customer", email: "owner@example.com" }, body);
  });
});

describe("mobile stands", () => {
  it("never shows another account's stand details", async () => {
    m.device.mockResolvedValue({ id: "device-1", deviceCode: "TR-ABC", status: "active", label: "Front desk", destinationType: "google_review" });
    m.portal.mockResolvedValue({ customer: { name: "Owner Name" }, businesses: [], stands: [], devices: [] });
    const other = await (await lookup.GET(call("/stands/lookup?code=tr-abc"))).json();
    expect(other).toEqual({ found: true, deviceCode: "TR-ABC", status: "active", needsActivation: false, mine: false });
    m.portal.mockResolvedValue({ customer: { name: "Owner Name" }, businesses: [], stands: [], devices: [{ id: "device-1" }] });
    expect((await (await lookup.GET(call("/stands/lookup?code=TR-ABC"))).json()).label).toBe("Front desk");
  });

  it("activates a stand on the signed-in account only", async () => {
    const details = { deviceCode: "TR-NEW", activationCode: "ABCD-1234", businessName: "Joe's Auto", destinationType: "direct_url", destinationUrl: "https://example.com" };
    expect((await activate.POST(call("/stands/activate", { method: "POST", body: { ...details, email: "someone@else.com" } }))).status).toBe(400);
    m.activate.mockResolvedValue({ ok: true, deviceCode: "TR-NEW", redirectPath: "/r/TR-NEW" });
    expect((await activate.POST(call("/stands/activate", { method: "POST", body: details }))).status).toBe(200);
    expect(m.activate).toHaveBeenCalledWith(expect.objectContaining({ email: "owner@example.com", name: "Owner Name", deviceCode: "TR-NEW" }), expect.any(Object));
  });

  it("reports a wrong activation code", async () => {
    m.activate.mockResolvedValue({ ok: false, reason: "invalid_activation_code", message: "That activation code doesn't match." });
    const details = { deviceCode: "TR-NEW", activationCode: "WRONG-1", businessName: "Joe's Auto", destinationType: "direct_url", destinationUrl: "https://example.com" };
    const response = await activate.POST(call("/stands/activate", { method: "POST", body: details }));
    expect(response.status).toBe(400);
    expect((await response.json()).code).toBe("INVALID_ACTIVATION_CODE");
  });

  it("checks the stand id and fields before saving an assignment", async () => {
    const params = (id: string) => ({ params: Promise.resolve({ id }) });
    expect((await standAssignment.POST(call("/stands/x", { method: "POST", body: { businessId: null, label: "Desk", version: 0 } }), params("not-a-uuid"))).status).toBe(400);
    expect((await standAssignment.POST(call(`/stands/${review}`, { method: "POST", body: { businessId: null, label: "Desk", version: 0, owner: "x" } }), params(review))).status).toBe(400);
  });
});
