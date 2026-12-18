import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ limit: vi.fn(), record: vi.fn(), list: vi.fn(), encode: vi.fn() }));

vi.mock("@/lib/auth-rate-limit", () => ({ checkLoginRateLimit: m.limit, recordLoginAttempt: m.record }));
vi.mock("@/lib/mobile-admin", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/mobile-admin")>()),
  getUnencodedDevices: m.list,
  recordEncodedTag: m.encode
}));

import { createCustomerMobileToken } from "@/lib/customer-auth";
import * as admin from "@/lib/mobile-admin";
import * as session from "@/app/api/mobile/v1/admin/session/route";
import * as devices from "@/app/api/mobile/v1/admin/devices/route";
import * as encoded from "@/app/api/mobile/v1/admin/devices/[id]/encoded/route";

const { adminMobileTokenResponse, EncoderUnavailableError, normalizeTagUid } = admin;
const standId = "5b0f6a4e-8f53-4f3a-9c4e-2d8f5b7a1c11";
const base = "https://taprater.com/api/mobile/v1/admin";

function call(path: string, method: string, body?: unknown, token?: string) {
  return new Request(`${base}${path}`, {
    method,
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
}

const encode = (token: string | undefined, body: unknown, id = standId) =>
  encoded.POST(call(`/devices/${id}/encoded`, "POST", body, token), { params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.resetAllMocks();
  process.env.ADMIN_EMAIL = "Owner@Example.com";
  process.env.ADMIN_PASSWORD = "owner-password-for-tests";
  process.env.ADMIN_SESSION_SECRET = "admin-secret-for-tests";
  process.env.CUSTOMER_SESSION_SECRET = "customer-secret-for-tests";
  m.limit.mockResolvedValue({ limited: false, context: { configured: false } });
});

afterEach(() => {
  for (const key of ["ADMIN_EMAIL", "ADMIN_PASSWORD", "ADMIN_SESSION_SECRET", "CUSTOMER_SESSION_SECRET"]) delete process.env[key];
});

describe("owner sign-in", () => {
  it("gives the owner an encoder token", async () => {
    const response = await session.POST(call("/session", "POST", { email: "owner@example.com", password: "owner-password-for-tests" }));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.email).toBe("owner@example.com");
    expect(body.token).toMatch(/^v2:admin-mobile:/);
    expect(m.record).toHaveBeenCalledWith(expect.anything(), true);
  });

  it("refuses a wrong password and counts the attempt", async () => {
    const response = await session.POST(call("/session", "POST", { email: "owner@example.com", password: "owner-password-for-test" }));
    expect(response.status).toBe(401);
    expect(m.record).toHaveBeenCalledWith(expect.anything(), false);
  });

  it("refuses anyone but the owner, and stops after too many tries", async () => {
    expect((await session.POST(call("/session", "POST", { email: "client@example.com", password: "owner-password-for-tests" }))).status).toBe(401);
    m.limit.mockResolvedValue({ limited: true, retryAfterSeconds: 900, context: {} });
    const limited = await session.POST(call("/session", "POST", { email: "owner@example.com", password: "owner-password-for-tests" }));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBe("900");
  });

  it("isn't offered when the admin login isn't configured", async () => {
    delete process.env.ADMIN_PASSWORD;
    expect((await session.POST(call("/session", "POST", { email: "owner@example.com", password: "x" }))).status).toBe(503);
  });
});

describe("encoder access", () => {
  it("lists the next stands for the owner", async () => {
    m.list.mockResolvedValue([{ id: standId, deviceCode: "TR-ABCD1234", url: "https://taprater.com/r/TR-ABCD1234" }]);
    const response = await devices.GET(call("/devices", "GET", undefined, adminMobileTokenResponse().token));
    expect(response.status).toBe(200);
    expect((await response.json()).devices[0].url).toBe("https://taprater.com/r/TR-ABCD1234");
  });

  it("never lets a client token in", async () => {
    const client = createCustomerMobileToken("owner@example.com");
    expect((await devices.GET(call("/devices", "GET", undefined, client))).status).toBe(401);
    expect((await encode(client, { tagUid: "04A1B2C3D4E5F6", locked: true })).status).toBe(401);
    expect((await devices.GET(call("/devices", "GET"))).status).toBe(401);
    expect(m.list).not.toHaveBeenCalled();
    expect(m.encode).not.toHaveBeenCalled();
  });

  it("signs every phone out when the admin password changes", async () => {
    const token = adminMobileTokenResponse().token;
    process.env.ADMIN_PASSWORD = "a-new-owner-password";
    expect((await devices.GET(call("/devices", "GET", undefined, token))).status).toBe(401);
  });

  it("says the encoder isn't set up before the columns exist", async () => {
    m.list.mockRejectedValue(new EncoderUnavailableError());
    const response = await devices.GET(call("/devices", "GET", undefined, adminMobileTokenResponse().token));
    expect(response.status).toBe(503);
    expect((await response.json()).code).toBe("ENCODER_UNAVAILABLE");
  });
});

describe("recording a programmed tag", () => {
  it("records the tag serial as plain uppercase hex", async () => {
    m.encode.mockResolvedValue({ ok: true, deviceCode: "TR-ABCD1234", tagUid: "04A1B2C3D4E5F6", locked: true });
    const response = await encode(adminMobileTokenResponse().token, { tagUid: "04:a1:b2:c3:d4:e5:f6", locked: true });
    expect(response.status).toBe(200);
    expect(m.encode).toHaveBeenCalledWith(standId, "04A1B2C3D4E5F6", true);
  });

  it("refuses a bad serial or stand id", async () => {
    const token = adminMobileTokenResponse().token;
    expect((await encode(token, { tagUid: "not-hex", locked: true })).status).toBe(400);
    expect((await encode(token, { tagUid: "04A1B2C3D4E5F6", locked: true }, "TR-ABCD1234")).status).toBe(400);
    expect((await encode(token, { tagUid: "04A1B2C3D4E5F6", locked: "yes" })).status).toBe(400);
    expect(m.encode).not.toHaveBeenCalled();
  });

  it("passes on a conflict (already locked, or the tag is on another stand)", async () => {
    m.encode.mockResolvedValue({ ok: false, status: 409, message: "That stand's tag is already locked." });
    const response = await encode(adminMobileTokenResponse().token, { tagUid: "04A1B2C3D4E5F6", locked: true });
    expect(response.status).toBe(409);
    expect((await response.json()).error).toBe("That stand's tag is already locked.");
  });

  it("normalizes serials the way phones report them", () => {
    expect(normalizeTagUid("04 a1 b2 c3 d4 e5 f6")).toBe("04A1B2C3D4E5F6");
    expect(normalizeTagUid("04-A1-B2")).toBeNull();
    expect(normalizeTagUid(42)).toBeNull();
  });
});
