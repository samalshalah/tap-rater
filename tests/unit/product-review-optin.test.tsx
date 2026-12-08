import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const mocks = vi.hoisted(() => ({ sql: vi.fn(), send: vi.fn() }));
vi.mock("@neondatabase/serverless", () => ({ neon: () => (strings: TemplateStringsArray, ...values: unknown[]) => mocks.sql(strings.join("?"), values) }));
vi.mock("@/lib/email", async original => ({ ...await original<typeof import("@/lib/email")>(), sendEmail: mocks.send }));
import { enrollReviewOptIn, noReviewConsentMessage, sendReviewInvitation } from "@/lib/product-reviews";
import { checkoutRequestSchema } from "@/lib/validators";
import { CheckoutDetailsForm } from "@/components/checkout/checkout-details-form";

const invitation = { id: "98d73b1e-d364-4077-8f7a-c351205ea3cf", customer_name: "Pat", email: "pat@example.com", expires_at: "2027-03-01T00:00:00.000Z", send_sequence: 0 };
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("DATABASE_URL", "postgres://user:pass@db.example.invalid/neondb");
  vi.stubEnv("CUSTOMER_SESSION_SECRET", "test-secret-for-review-links");
  mocks.send.mockResolvedValue({ sent: true });
});

describe("product review invitations are opt-in", () => {
  it("refuses to email a buyer who didn't tick the checkout box", async () => {
    mocks.sql.mockResolvedValueOnce([]);
    await expect(sendReviewInvitation({ name: "Pat", email: "Pat@Example.com" })).rejects.toMatchObject({ message: noReviewConsentMessage, status: 403 });
    expect(mocks.sql).toHaveBeenCalledTimes(1);
    expect(mocks.sql.mock.calls[0][0]).toContain("product_review_optins");
    expect(mocks.sql.mock.calls[0][0]).toContain("status = 'paid'");
    expect(mocks.sql.mock.calls[0][1]).toEqual(["pat@example.com"]);
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it("emails a paid buyer who opted in at checkout", async () => {
    mocks.sql.mockResolvedValueOnce([{ "?column?": 1 }]).mockResolvedValueOnce([invitation]).mockResolvedValue([]);
    await expect(sendReviewInvitation({ name: "Pat", email: "pat@example.com" })).resolves.toEqual({ id: invitation.id, sent: true });
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });
  it("emails a customer the admin confirms agreed another way, without the checkout check", async () => {
    mocks.sql.mockResolvedValueOnce([invitation]).mockResolvedValue([]);
    await sendReviewInvitation({ name: "Pat", email: "pat@example.com", agreed: true });
    expect(mocks.sql.mock.calls[0][0]).not.toContain("product_review_optins");
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });
  it("records the checkout opt-in only when ticked on a real (live, non-internal) checkout", async () => {
    mocks.sql.mockResolvedValue([]);
    await enrollReviewOptIn("cs_live_abc", false, false);
    await enrollReviewOptIn("cs_live_abc", true, true);
    await enrollReviewOptIn("cs_test_abc", true, false);
    expect(mocks.sql).not.toHaveBeenCalled();
    await enrollReviewOptIn("cs_live_abc", true, false);
    expect(mocks.sql).toHaveBeenCalledTimes(1);
    expect(mocks.sql.mock.calls[0][0]).toContain("INSERT INTO product_review_optins");
    expect(mocks.sql.mock.calls[0][1]).toEqual(["cs_live_abc"]);
  });
  it("defaults the checkout opt-in to off", () => {
    const shape = checkoutRequestSchema.shape.reviewConsent;
    expect(shape.parse(undefined)).toBe(false);
  });
  it("shows the checkout box unticked by default", () => {
    const noop = () => {};
    const html = renderToStaticMarkup(<CheckoutDetailsForm startPayment={async () => {}} hasHostedMultiLink={false}
      customer={{ firstName: "", lastName: "", name: "", email: "", phone: "", createAccount: false } as never} setCustomer={noop}
      shipping={{ name: "", line1: "", line2: "", city: "", state: "", postalCode: "", country: "US", phone: "" } as never} setShipping={noop}
      differentRecipient={false} setDifferentRecipient={noop} setIsFillingAddress={noop} error="" reminderConsent={false} setReminderConsent={noop}
      reviewConsent={false} setReviewConsent={noop} isStartingPayment={false} isFillingAddress={false} rows={[]} />);
    expect(html).toContain("Ask me how my stand is working");
    const box = html.slice(0, html.indexOf("Ask me how my stand is working")).split("<input").pop() ?? "";
    expect(box).toContain('type="checkbox"');
    expect(box).not.toContain("checked");
  });
});
