import { describe, expect, it, vi, beforeEach } from "vitest";
import { bulkOrderRequestSchema } from "@/lib/bulk-order-request";
import { contactFormSchema } from "@/lib/validators";
import { POST } from "@/app/api/forms/contact/route";
import { saveContactRequest } from "@/lib/request-repository";
import { sendRequestNotification } from "@/lib/request-notifications";
import { verifySupportForm } from "@/lib/support-form-security";

vi.mock("@/lib/db", () => ({ getSupabaseAdmin: () => ({}), hasSupabaseAdminConfig: () => true }));
vi.mock("@/lib/request-repository", () => ({ saveContactRequest: vi.fn() }));
vi.mock("@/lib/request-notifications", () => ({ sendRequestNotification: vi.fn() }));
vi.mock("@/lib/support-form-security", () => ({ checkSupportFormRateLimit: vi.fn(), checkSupportFormDuplicate: vi.fn(), verifySupportForm: vi.fn() }));
const request = { topic: "bulk_order", name: "Test Buyer", email: "buyer@example.com", business: "Test Business", product: "Custom NFC Stands", quantity: 25, locations: 5, notes: "Different logos for each location" };
const post = (body: unknown) => POST(new Request("https://taprater.com/api/forms/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
beforeEach(() => vi.resetAllMocks());
describe("bulk order requests", () => {
  it("preserves the order details in the existing contact storage format", () => {
    const data = bulkOrderRequestSchema.parse(request);
    expect(contactFormSchema.safeParse(data).success).toBe(true);
    for (const detail of ["Business: Test Business", "Quantity: 25", "Locations: 5", request.notes]) expect(data.message).toContain(detail);
  });
  it.each([0, -1, 1.5, 100001, "invalid"])("rejects invalid quantities %s", quantity => {
    expect(bulkOrderRequestSchema.safeParse({ ...request, quantity }).success).toBe(false);
  });
  it("stores and notifies the team with a bulk order subject", async () => {
    expect((await post(request)).status).toBe(200);
    expect(saveContactRequest).toHaveBeenCalledWith({}, bulkOrderRequestSchema.parse(request));
    expect(sendRequestNotification).toHaveBeenCalledWith(expect.objectContaining({ subject: "New Tap Rater bulk order request" }));
    expect(verifySupportForm).toHaveBeenCalled();
  });
  it("does not save or notify when security verification fails", async () => {
    vi.mocked(verifySupportForm).mockResolvedValueOnce(new Response("Rejected", { status: 403 }) as never);
    expect((await post(request)).status).toBe(403);
    expect(saveContactRequest).not.toHaveBeenCalled();
    expect(sendRequestNotification).not.toHaveBeenCalled();
  });
  it("rejects incomplete requests without sending a notification", async () => {
    expect((await post({ ...request, business: "" })).status).toBe(400);
    expect(sendRequestNotification).not.toHaveBeenCalled();
  });
  it("continues to accept ordinary contact requests", async () => {
    expect((await post({ name: "Test Buyer", email: "buyer@example.com", message: "Help with my existing stand." })).status).toBe(200);
    expect(sendRequestNotification).toHaveBeenCalledWith(expect.objectContaining({ subject: "New Tap Rater contact request" }));
  });
});
