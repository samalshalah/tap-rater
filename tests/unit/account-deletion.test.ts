import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ active: vi.fn(), request: vi.fn(), portal: vi.fn() }));

vi.mock("@/lib/customer-auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/customer-auth")>()),
  isActiveCustomerSession: m.active
}));
vi.mock("@/lib/customer-portal", () => ({ getCustomerPortal: m.portal }));
vi.mock("@/lib/account-deletion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/account-deletion")>()),
  requestAccountDeletion: m.request
}));

import { createCustomerMobileToken } from "@/lib/customer-auth";
import * as deletion from "@/lib/account-deletion";
import * as route from "@/app/api/mobile/v1/account/delete-request/route";

const actual = await vi.importActual<typeof import("@/lib/account-deletion")>("@/lib/account-deletion");

function call(body?: unknown, token: string | null = createCustomerMobileToken("owner@example.com")) {
  return new Request("https://taprater.com/api/mobile/v1/account/delete-request", {
    method: "POST",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  process.env.CUSTOMER_SESSION_SECRET = "customer-secret-for-tests";
  m.active.mockResolvedValue(true);
  m.portal.mockResolvedValue({ customer: { name: "Sam Owner" } });
  m.request.mockResolvedValue({ requested: true });
});

afterEach(() => {
  delete process.env.CUSTOMER_SESSION_SECRET;
});

describe("Delete my account (app)", () => {
  it("sends a request for the signed-in account only", async () => {
    const response = await route.POST(call({ reason: "Closing the shop" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ requested: true });
    expect(m.request).toHaveBeenCalledWith({ email: "owner@example.com", name: "Sam Owner", reason: "Closing the shop", source: "app" });
  });

  it("refuses an email in the body, an over-long reason, or no sign-in", async () => {
    expect((await route.POST(call({ email: "someone@example.com" }))).status).toBe(400);
    expect((await route.POST(call({ reason: "x".repeat(1001) }))).status).toBe(400);
    expect((await route.POST(call({}, null))).status).toBe(401);
    expect(m.request).not.toHaveBeenCalled();
  });

  it("points to email when requests can't be saved", async () => {
    m.request.mockRejectedValue(new deletion.DeletionRequestUnavailableError());
    const response = await route.POST(call({}));
    expect(response.status).toBe(503);
    expect((await response.json()).error).toContain("support@taprater.com");
  });
});

describe("the saved request", () => {
  it("is saved with support requests and emailed to support", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const notify = vi.fn().mockResolvedValue({ sent: true });
    const result = await actual.requestAccountDeletion(
      { email: "Owner@Example.com", name: "Sam Owner", reason: "  ", source: "app" },
      { save, notify, configured: () => true, client: () => ({}) }
    );
    expect(result).toEqual({ requested: true });
    const saved = save.mock.calls[0][1];
    expect(saved.email).toBe("owner@example.com");
    expect(saved.message).toContain("ACCOUNT DELETION REQUEST");
    expect(saved.message).toContain("signed in as owner@example.com");
    expect(saved.message).toContain("No reason given.");
    expect(notify.mock.calls[0][0].subject).toBe("Account deletion request");
  });

  it("is still saved when the email fails", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const notify = vi.fn().mockRejectedValue(new Error("down"));
    await expect(actual.requestAccountDeletion({ email: "a@b.co", source: "app" }, { save, notify, configured: () => true, client: () => ({}) })).resolves.toEqual({ requested: true });
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][1].name).toBe("a@b.co");
  });

  it("says so when request storage isn't configured", async () => {
    await expect(actual.requestAccountDeletion({ email: "a@b.co", source: "app" }, { configured: () => false })).rejects.toBeInstanceOf(actual.DeletionRequestUnavailableError);
  });
});
