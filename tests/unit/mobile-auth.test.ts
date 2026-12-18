import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ active: vi.fn() }));
vi.mock("@/lib/customer-auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/customer-auth")>()),
  isActiveCustomerSession: m.active
}));

import {
  createCustomerMobileToken,
  createCustomerSessionValue,
  parseCustomerMobileToken,
  parseCustomerSession
} from "@/lib/customer-auth";
import { bearerToken, requireMobileCustomer } from "@/lib/mobile-api";

const day = 24 * 60 * 60 * 1000;
const withToken = (token?: string, extra: Record<string, string> = {}) =>
  new Request("https://taprater.com/api/mobile/v1/me", { headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...extra } });

describe("phone app sign-in token", () => {
  beforeEach(() => {
    process.env.CUSTOMER_SESSION_SECRET = "customer-secret-for-tests";
    process.env.ADMIN_SESSION_SECRET = "admin-secret-for-tests";
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-18T12:00:00.000Z"));
    m.active.mockReset().mockResolvedValue(true);
  });

  afterEach(() => {
    vi.useRealTimers();
    delete process.env.CUSTOMER_SESSION_SECRET;
    delete process.env.ADMIN_SESSION_SECRET;
  });

  it("creates and reads a token for the lower-cased email", () => {
    expect(parseCustomerMobileToken(createCustomerMobileToken("Owner@Example.com"))).toEqual({ email: "owner@example.com", issuedAt: Date.now() });
  });

  it("lasts 90 days", () => {
    expect(parseCustomerMobileToken(createCustomerMobileToken("owner@example.com", Date.now() - 89 * day))).not.toBeNull();
    expect(parseCustomerMobileToken(createCustomerMobileToken("owner@example.com", Date.now() - 91 * day))).toBeNull();
  });

  it("is not interchangeable with the website cookie", () => {
    expect(parseCustomerMobileToken(createCustomerSessionValue("owner@example.com"))).toBeNull();
    expect(parseCustomerSession(createCustomerMobileToken("owner@example.com"))).toBeNull();
  });

  it("rejects a tampered token", () => {
    const token = createCustomerMobileToken("owner@example.com");
    expect(parseCustomerMobileToken(token.replace("owner@", "other@"))).toBeNull();
  });

  it("reads only a well-formed Bearer header", () => {
    expect(bearerToken(withToken("abcdefghijkl"))).toBe("abcdefghijkl");
    expect(bearerToken(withToken(undefined, { authorization: "Basic abcdefghijkl" }))).toBeUndefined();
    expect(bearerToken(withToken(undefined))).toBeUndefined();
  });

  it("signs in a client with a valid token on an active account", async () => {
    const auth = await requireMobileCustomer(withToken(createCustomerMobileToken("owner@example.com")));
    expect(auth.response).toBeNull();
    expect(auth.actor).toEqual({ kind: "customer", email: "owner@example.com" });
    expect(m.active).toHaveBeenCalledWith("owner@example.com", Date.now());
  });

  it("refuses a missing token, a website cookie, or an account signed out everywhere", async () => {
    expect((await requireMobileCustomer(withToken())).response?.status).toBe(401);
    const cookie = createCustomerSessionValue("owner@example.com");
    expect((await requireMobileCustomer(withToken(undefined, { cookie: `taprater_customer=${cookie}` }))).response?.status).toBe(401);
    expect((await requireMobileCustomer(withToken(cookie))).response?.status).toBe(401);
    m.active.mockResolvedValue(false);
    expect((await requireMobileCustomer(withToken(createCustomerMobileToken("owner@example.com")))).response?.status).toBe(401);
  });
});
