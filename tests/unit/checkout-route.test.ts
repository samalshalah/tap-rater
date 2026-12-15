import { customStandItem } from "../helpers/custom-stand";
import { afterEach, describe, expect, it, vi } from "vitest";
import { migratedProducts } from "@/data/migrated-products";
import { handleCheckoutPost, type CheckoutRouteDependencies } from "@/lib/checkout-route";
import { defaultOffers } from "@/lib/offers";

const configuredStandardPayload = {
  checkoutAttemptId: "checkout-attempt-unit-001",
  items: [customStandItem()],
  customer: {
    email: "buyer@example.com",
    name: "Buyer Name",
    phone: "555-0100",
    createAccount: false
  },
  shippingAddress: {
    name: "Buyer Name",
    line1: "100 Main St",
    line2: "",
    city: "Richmond",
    state: "VA",
    postalCode: "23219",
    country: "US",
    phone: "555-0100"
  }
};

function createCheckoutRequest(payload: unknown) {
  return new Request("https://taprater.test/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

function createDependencies(overrides: Partial<CheckoutRouteDependencies> = {}) {
  return {
    verifyBrandedProofs: vi.fn().mockResolvedValue(undefined),
    createPendingOrder: vi.fn().mockResolvedValue({ ok: true }),
    createRequestId: () => "checkout_test_request",
    createStripeSession: vi.fn().mockResolvedValue({ id: "cs_test_123", client_secret: "cs_test_123_secret_unit" }),
    getProducts: vi.fn().mockResolvedValue(migratedProducts),
    resolveStripeCustomerId: vi.fn().mockResolvedValue(null),
    getShippingSettings: vi.fn().mockResolvedValue({
      shippingMode: "flat",
      flatShippingAmountCents: 699,
      allowedCountryCodes: ["US"],
      handlingTimeText: "",
      supportedRegionsText: "United States",
      defaultCarrierNotes: "",
      customerFacingShippingNote: ""
    }),
    getTaxSettings: vi.fn().mockResolvedValue({
      taxMode: "manual",
      manualTaxRateBps: 600,
      taxLabel: "Virginia sales tax",
      taxableStates: ["VA"],
      taxRecurring: false,
      taxShipping: false,
      customerFacingTaxNote: "Sales tax is calculated from the shipping address before payment."
    }),
    getSiteUrl: () => "https://taprater.test",
    hasOrderPersistence: () => true,
    logger: {
      error: vi.fn(),
      info: vi.fn(),
      warn: vi.fn()
    },
    orderTimeoutMs: 50,
    stripeTimeoutMs: 50,
    ...overrides
  };
}

describe("checkout route reliability", () => {
  it("persists exactly the same discounted total that Stripe receives", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_unit";
    const dependencies = createDependencies({ getOffersSettings: async () => defaultOffers });
    const payload = structuredClone(configuredStandardPayload);
    payload.items[0].quantity = 2;
    const response = await handleCheckoutPost(createCheckoutRequest(payload), dependencies);
    expect(response.status).toBe(200);
    const stripe = vi.mocked(dependencies.createStripeSession).mock.calls[0][0];
    const order = vi.mocked(dependencies.createPendingOrder).mock.calls[0][0];
    expect(stripe.cart.totalCents).toBe(7200);
    expect(order.subtotalCents).toBe(7200);
    expect(order.shippingAmountCents).toBe(0);
    expect(order.totalCents).toBe(7632);
    expect(order.rows[0].discountCents).toBe(600);
    expect(order.rows[0].quantity).toBe(2);
  });
  it("requires review instead of charging when the displayed offer total is stale", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_unit";
    const dependencies = createDependencies({ getOffersSettings: async () => defaultOffers });
    const response = await handleCheckoutPost(createCheckoutRequest({ ...configuredStandardPayload, quotedTotalCents: 1 }), dependencies);
    expect(response.status).toBe(409);
    expect(dependencies.createStripeSession).not.toHaveBeenCalled();
  });
  afterEach(() => {
    delete process.env.STRIPE_MODE;
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    delete process.env.STRIPE_WEBHOOK_SECRET;
  });

  it("does not create a payment or order when the authoritative catalog cannot be read", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_unit";
    const dependencies = createDependencies({ getProducts: vi.fn().mockRejectedValue(new Error("catalog unavailable")) });
    const response = await handleCheckoutPost(createCheckoutRequest(configuredStandardPayload), dependencies);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Product pricing and availability could not be verified. Please try again." });
    expect(dependencies.createStripeSession).not.toHaveBeenCalled();
    expect(dependencies.createPendingOrder).not.toHaveBeenCalled();
  });

  it("does not create a partial payment when one cart item becomes unavailable", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_unit";
    const dependencies = createDependencies();
    const response = await handleCheckoutPost(createCheckoutRequest({ ...configuredStandardPayload,
      items: [...configuredStandardPayload.items, { ...configuredStandardPayload.items[0], productId: "unavailable" }]
    }), dependencies);
    expect(response.status).toBe(400);
    expect(dependencies.createStripeSession).not.toHaveBeenCalled();
    expect(dependencies.createPendingOrder).not.toHaveBeenCalled();
  });

  it("returns invalid payloads quickly before checking Stripe configuration", async () => {
    const dependencies = createDependencies();

    const response = await handleCheckoutPost(createCheckoutRequest({ items: "not-a-cart" }), dependencies);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({ error: "Customer and shipping details are required before payment." });
    expect(dependencies.createStripeSession).not.toHaveBeenCalled();
    expect(dependencies.createPendingOrder).not.toHaveBeenCalled();
  });

  it("returns invalid carts quickly before creating a Stripe session", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_unit";
    const dependencies = createDependencies();

    const response = await handleCheckoutPost(
      createCheckoutRequest({
        items: [
          {
            productId: "missing-product",
            optionId: "standard_direct",
            quantity: 1,
            setup: {
              destinationUrl: "https://example.com",
              proofApproved: true
            }
          }
        ],
        customer: configuredStandardPayload.customer,
        checkoutAttemptId: configuredStandardPayload.checkoutAttemptId,
        shippingAddress: configuredStandardPayload.shippingAddress
      }),
      dependencies
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toMatchObject({ reason: "empty_cart" });
    expect(dependencies.createStripeSession).not.toHaveBeenCalled();
    expect(dependencies.createPendingOrder).not.toHaveBeenCalled();
  });

  it("returns a clean timeout response and does not create an order when Stripe hangs", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_unit";
    const createPendingOrder = vi.fn().mockResolvedValue({ ok: true });
    const dependencies = createDependencies({
      createPendingOrder,
      createStripeSession: vi.fn(() => new Promise<never>(() => undefined)),
      stripeTimeoutMs: 1
    });

    const response = await handleCheckoutPost(createCheckoutRequest(configuredStandardPayload), dependencies);
    const body = await response.json();

    expect(response.status).toBe(504);
    expect(body).toEqual({ error: "Stripe Checkout timed out. Please try again." });
    expect(createPendingOrder).not.toHaveBeenCalled();
  });

  it("does not create an order when Stripe session creation fails", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_unit";
    const createPendingOrder = vi.fn().mockResolvedValue({ ok: true });
    const dependencies = createDependencies({
      createPendingOrder,
      createStripeSession: vi.fn().mockRejectedValue(new Error("Stripe network failure"))
    });

    const response = await handleCheckoutPost(createCheckoutRequest(configuredStandardPayload), dependencies);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toEqual({ error: "Stripe Checkout could not be started." });
    expect(createPendingOrder).not.toHaveBeenCalled();
  });

  it("does not create an order when embedded Checkout omits the client secret", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_unit";
    const createPendingOrder = vi.fn().mockResolvedValue({ ok: true });
    const dependencies = createDependencies({
      createPendingOrder,
      createStripeSession: vi.fn().mockResolvedValue({ id: "cs_test_123" })
    });

    const response = await handleCheckoutPost(createCheckoutRequest(configuredStandardPayload), dependencies);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toEqual({ error: "Stripe Checkout Session could not be created." });
    expect(createPendingOrder).not.toHaveBeenCalled();
  });

  it("creates a pending order only after Stripe returns an embedded checkout session", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_unit";
    const dependencies = createDependencies();

    const response = await handleCheckoutPost(createCheckoutRequest(configuredStandardPayload), dependencies);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({
      checkoutMode: "embedded",
      clientSecret: "cs_test_123_secret_unit",
      sessionId: "cs_test_123"
    });
    expect(dependencies.createStripeSession).toHaveBeenCalledOnce();
    expect(dependencies.createStripeSession).toHaveBeenCalledWith(
      expect.objectContaining({
        idempotencyKey: "checkout-checkout-attempt-unit-001",
        stripeMode: "test",
        shippingSettings: expect.objectContaining({ shippingMode: "flat" }),
        taxSettings: expect.objectContaining({ manualTaxRateBps: 600 })
      })
    );
    expect(dependencies.createPendingOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        totalCents: 4833,
        shippingAmountCents: 699,
        shippingMode: "flat",
        taxAmountCents: 234,
        taxSettings: expect.objectContaining({ taxLabel: "Virginia sales tax" })
      })
    );
  });

  it("passes an authenticated customer's existing Stripe profile into Checkout", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_unit";
    const dependencies = createDependencies({
      resolveStripeCustomerId: vi.fn().mockResolvedValue("cus_test_existing")
    });

    const request = createCheckoutRequest(configuredStandardPayload);
    const response = await handleCheckoutPost(request, dependencies);

    expect(response.status).toBe(200);
    expect(dependencies.resolveStripeCustomerId).toHaveBeenCalledWith({
      request,
      email: "buyer@example.com",
      stripeMode: "test"
    });
    expect(dependencies.createStripeSession).toHaveBeenCalledWith(
      expect.objectContaining({ stripeCustomerId: "cus_test_existing" })
    );
  });

  it("retains configurable flat shipping when unconditional country shipping is explicitly disabled", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_unit";
    const dependencies = createDependencies({
      getOffersSettings:async()=>({...defaultOffers,enabled:false,shipping:{...defaultOffers.shipping,freeCountryCodes:[]}}),
      getShippingSettings: vi.fn().mockResolvedValue({
        shippingMode: "flat",
        flatShippingAmountCents: 795,
        allowedCountryCodes: ["US"],
        handlingTimeText: "",
        supportedRegionsText: "United States",
        defaultCarrierNotes: "",
        customerFacingShippingNote: ""
      })
    });

    const response = await handleCheckoutPost(createCheckoutRequest(configuredStandardPayload), dependencies);

    expect(response.status).toBe(200);
    expect(dependencies.createPendingOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        subtotalCents: 3900,
        totalCents: 4929,
        shippingAmountCents: 795,
        shippingMode: "flat"
      })
    );
  });

  it.each([
    [2, { subtotalCents: 7800, totalCents: 8967, shippingAmountCents: 699, shippingMode: "flat", taxAmountCents: 468 }],
    [3, { subtotalCents: 11700, totalCents: 12402, shippingAmountCents: 0, shippingMode: "free", taxAmountCents: 702 }]
  ])("charges $6.99 below 3 stands and records free shipping from 3 stands (%i stands)", async (quantity, expected) => {
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_unit";
    const dependencies = createDependencies();

    const response = await handleCheckoutPost(
      createCheckoutRequest({
        items: [
        {
          ...configuredStandardPayload.items[0],
          quantity
        }
      ],
      checkoutAttemptId: configuredStandardPayload.checkoutAttemptId,
      customer: configuredStandardPayload.customer,
      shippingAddress: configuredStandardPayload.shippingAddress
    }),
      dependencies
    );

    expect(response.status).toBe(200);
    expect(dependencies.createPendingOrder).toHaveBeenCalledWith(expect.objectContaining(expected));
    const stripe = vi.mocked(dependencies.createStripeSession).mock.calls[0][0];
    expect(stripe.cart.totalCents).toBe(expected.subtotalCents);
  });

  it("rejects mismatched live keys while Stripe mode is test", async () => {
    process.env.STRIPE_MODE = "test";
    process.env.STRIPE_SECRET_KEY = "sk_live_unit";
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_live_unit";
    const dependencies = createDependencies();

    const response = await handleCheckoutPost(createCheckoutRequest(configuredStandardPayload), dependencies);
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toEqual({ error: "Stripe test mode is not configured. Use sk_test_ and pk_test_ keys only." });
    expect(dependencies.createStripeSession).not.toHaveBeenCalled();
    expect(dependencies.createPendingOrder).not.toHaveBeenCalled();
  });

  it("allows live mode only with live keys and a webhook secret", async () => {
    process.env.STRIPE_MODE = "live";
    process.env.STRIPE_SECRET_KEY = "sk_live_unit";
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_live_unit";
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_live_unit";
    const dependencies = createDependencies({
      createStripeSession: vi.fn().mockResolvedValue({ id: "cs_live_123", client_secret: "cs_live_123_secret_unit" })
    });

    const response = await handleCheckoutPost(createCheckoutRequest(configuredStandardPayload), dependencies);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({
      checkoutMode: "embedded",
      clientSecret: "cs_live_123_secret_unit",
      sessionId: "cs_live_123"
    });
    expect(dependencies.createStripeSession).toHaveBeenCalledWith(
      expect.objectContaining({
        stripeMode: "live",
        shippingSettings: expect.objectContaining({ shippingMode: "flat" }),
        taxSettings: expect.objectContaining({ manualTaxRateBps: 600 })
      })
    );
    expect(dependencies.createPendingOrder).toHaveBeenCalledOnce();
  });

  it("rejects live mode when the webhook secret is missing", async () => {
    process.env.STRIPE_MODE = "live";
    process.env.STRIPE_SECRET_KEY = "sk_live_unit";
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_live_unit";
    const dependencies = createDependencies();

    const response = await handleCheckoutPost(createCheckoutRequest(configuredStandardPayload), dependencies);
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toEqual({ error: "Stripe live webhook is not configured." });
    expect(dependencies.createStripeSession).not.toHaveBeenCalled();
    expect(dependencies.createPendingOrder).not.toHaveBeenCalled();
  });
});

it("rejects paused Growth add-ons before pricing, orders, or Stripe side effects", async () => {
 const dependencies=createDependencies();
 const response=await handleCheckoutPost(createCheckoutRequest({...configuredStandardPayload,marketing:{cadence:"month",locations:1,acceptedTerms:true}}),dependencies);
 expect(response.status).toBe(503);
 expect(dependencies.getProducts).not.toHaveBeenCalled();
 expect(dependencies.createStripeSession).not.toHaveBeenCalled();
 expect(dependencies.createPendingOrder).not.toHaveBeenCalled();
});
