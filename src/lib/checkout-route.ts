import { enrollCheckoutReminder } from "@/lib/checkout-reminders";
import { enrollReviewOptIn } from "@/lib/product-reviews";
import {requireCustomerApi} from '@/lib/customer-auth';
import {createMarketingCheckout,prepareMarketingBuyer} from '@/lib/marketing-subscriptions';
import {marketingAmount,type MarketingPurchase} from '@/lib/marketing-plan';
import { requestIsInternal } from "@/lib/storefront-analytics-server";
import { getOffersSettings } from "@/lib/offer-settings";
import { defaultOffers, offerShippingSettings, quoteOffers, type OffersSettings } from "@/lib/offers";
import { pauseAutomaticOffers } from "@/lib/offer-pause";
import { linkAnalyticsCheckout } from "@/lib/storefront-analytics-server";
import { NextResponse } from "next/server";
import type { MigratedProduct } from "@/data/migrated-products";
import {
  STRIPE_CHECKOUT_TIMEOUT_MS,
  createCheckoutSessionParams,
  getCheckoutSiteUrl,
  getStripePublishableKey,
  getStripeClient,
  isCheckoutTimeoutError,
  validateCheckoutCart,
  validateStripeRuntimeConfig,
  withTimeout,
  type CheckoutCartRow,
  type ValidatedCheckoutCart,
} from "@/lib/checkout";
import { findAuthenticatedStripeCustomerIdForCheckout } from "@/lib/customer-billing";
import { getSupabaseAdmin, hasSupabaseAdminConfig } from "@/lib/db";
import { createPendingOrderForCheckout } from "@/lib/orders";
import { getCheckoutProducts } from "@/lib/product-repository";
import {
  getCheckoutShippingAmountCents,
  getCheckoutShippingMode,
  getShippingSettings,
  type ShippingSettingsInput,
} from "@/lib/shipping-settings";
import { countStands } from "@/lib/shipping-rules";
import {
  getCheckoutTaxableAmountCents,
  getCheckoutTaxAmountCents,
} from "@/lib/tax-rules";
import { getTaxSettings, type TaxSettingsInput } from "@/lib/tax-settings";
import {
  checkoutRequestSchema,
  type CheckoutCustomerInput,
  type CheckoutShippingAddressInput,
} from "@/lib/validators";
import {
  bindBrandedHostedCheckout,
  verifyBrandedCheckoutProofs,
} from "@/lib/branded-proof";

type CheckoutRouteLogger = Pick<Console, "error" | "info" | "warn">;

type StripeCheckoutSessionResult = {
  id?: string | null;
  client_secret?: string | null;
  url?: string | null;
};

type PendingOrderResult = Awaited<
  ReturnType<typeof createPendingOrderForCheckout>
>;

export type CheckoutRouteDependencies = {
  verifyBrandedProofs?: typeof verifyBrandedCheckoutProofs;
  bindBrandedCheckout?: typeof bindBrandedHostedCheckout;
  createPendingOrder: (input: {
    stripeCheckoutSessionId: string;
    rows: CheckoutCartRow[];
    subtotalCents: number;
    totalCents: number;
    currency: string;
    customer: CheckoutCustomerInput;
    shippingAddress: CheckoutShippingAddressInput;
    shippingAmountCents?: number;
    shippingMode?: "manual" | "free" | "flat";
    taxAmountCents?: number;
    taxSettings?: TaxSettingsInput;
  }) => Promise<PendingOrderResult>;
  createRequestId: () => string;
  createStripeSession: (input: {
    marketing?:MarketingPurchase;
    cart: Extract<ValidatedCheckoutCart, { ok: true }>;
    customer: CheckoutCustomerInput;
    shippingAddress: CheckoutShippingAddressInput;
    siteUrl: string;
    stripeCustomerId?: string | null;
    stripeMode: "test" | "live";
    shippingSettings: ShippingSettingsInput;
    taxSettings: TaxSettingsInput;
    idempotencyKey: string;
  }) => Promise<StripeCheckoutSessionResult>;
  getProducts: () => Promise<MigratedProduct[]>;
  resolveStripeCustomerId: (input: {
    request: Request;
    email: string;
    stripeMode: "test" | "live";
  }) => Promise<string | null>;
  getShippingSettings: () => Promise<ShippingSettingsInput>;
  getTaxSettings: () => Promise<TaxSettingsInput>;
  getOffersSettings?: () => Promise<OffersSettings>;
  getSiteUrl: (requestOrigin?: string | null) => string;
  hasOrderPersistence: () => boolean;
  logger: CheckoutRouteLogger;
  orderTimeoutMs: number;
  stripeTimeoutMs: number;
};

export async function handleCheckoutPost(
  request: Request,
  dependencies: CheckoutRouteDependencies = checkoutRouteDependencies,
) {
  const requestId = dependencies.createRequestId();
  const parsed = checkoutRequestSchema.safeParse(
    await request.json().catch(() => null),
  );

  if (!parsed.success) {
    logCheckout(dependencies.logger, "warn", requestId, "invalid_payload");
    return NextResponse.json(
      { error: "Customer and shipping details are required before payment." },
      { status: 400 },
    );
  }

  if (parsed.data.marketing) {
    return NextResponse.json({error:"New package subscriptions are currently unavailable."},{status:503});
  }

  logCheckout(dependencies.logger, "info", requestId, "parsed_cart", {
    itemCount: parsed.data.items.length,
    items: parsed.data.items.map((item) => ({
      productId: item.productId,
      optionId: item.optionId ?? "standard_direct",
      quantity: item.quantity,
    })),
  });
  logCheckout(dependencies.logger, "info", requestId, "stripe_key_check", {
    mode: process.env.STRIPE_MODE || "test",
    secretKeyPrefix: getSafeStripeKeyPrefix(process.env.STRIPE_SECRET_KEY),
    publishableKeyPrefix: getSafeStripeKeyPrefix(getStripePublishableKey()),
    hasWebhookSecret: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
  });

  const stripeConfig = validateStripeRuntimeConfig();

  if (!stripeConfig.ok) {
    logCheckout(
      dependencies.logger,
      "warn",
      requestId,
      "stripe_config_invalid",
      {
        mode: stripeConfig.mode,
      },
    );
    return NextResponse.json({ error: stripeConfig.error }, { status: 503 });
  }

  if (!dependencies.hasOrderPersistence()) {
    logCheckout(
      dependencies.logger,
      "warn",
      requestId,
      "order_persistence_missing",
    );
    return NextResponse.json(
      {
        error:
          "Database order persistence is required before checkout can be used.",
      },
      { status: 503 },
    );
  }

  let products: MigratedProduct[];
  try {
    products = await dependencies.getProducts();
  } catch {
    logCheckout(dependencies.logger, "warn", requestId, "catalog_unavailable");
    return NextResponse.json(
      {
        error:
          "Product pricing and availability could not be verified. Please try again.",
      },
      { status: 503 },
    );
  }
  let offers: OffersSettings;
  try { offers = await (dependencies.getOffersSettings ?? (() => Promise.resolve(pauseAutomaticOffers(defaultOffers))))(); }
  catch { return NextResponse.json({ error: "Offers could not be verified. Please retry." }, { status: 503 }); }
  const shippingSettings = offerShippingSettings(await dependencies.getShippingSettings(), offers, parsed.data.shippingAddress.country);
  if (!shippingSettings.allowedCountryCodes.includes(parsed.data.shippingAddress.country)) return NextResponse.json({ error: "Shipping is not available to this country." }, { status: 400 });
  const taxSettings = await dependencies.getTaxSettings();
  logCheckout(dependencies.logger, "info", requestId, "products_loaded", {
    count: products.length,
  });
  const cart = validateCheckoutCart(parsed.data.items, products);

  if (!cart.ok) {
    logCheckout(
      dependencies.logger,
      "warn",
      requestId,
      "cart_validation_failed",
      { reason: cart.reason },
    );
    return NextResponse.json(
      { error: cart.message, reason: cart.reason },
      { status: 400 },
    );
  }

  try {
    await (dependencies.verifyBrandedProofs ?? verifyBrandedCheckoutProofs)(
      cart.rows,
      parsed.data.checkoutAttemptId,
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Artwork approval could not be verified.",
      },
      { status: 400 },
    );
  }

  const promotion = quoteOffers(cart.rows.map(row => ({ ...row, recurring: row.destinationMode === "HOSTED" })), offers);
  cart.rows = cart.rows.map((row, i) => ({ ...row, lineSubtotalCents: row.lineSubtotalCents - promotion.lineDiscounts[i], ...(promotion.lineDiscounts[i] ? { discountCents: promotion.lineDiscounts[i], offerId: promotion.offerId!, offerLabel: promotion.label! } : {}) }));
  cart.totalCents = promotion.subtotalCents;

  logCheckout(dependencies.logger, "info", requestId, "cart_validated", {
    itemCount: cart.rows.length,
    totalCents: cart.totalCents,
  });
  const standCount = countStands(cart.rows);
  const shippingAmountCents = getCheckoutShippingAmountCents(
    shippingSettings,
    cart.totalCents,
    standCount,
  );
  const shippingMode = getCheckoutShippingMode(
    shippingSettings,
    cart.totalCents,
    standCount,
  );
  const taxAmountCents = getCheckoutTaxAmountCents(
    taxSettings,
    getCheckoutTaxableAmountCents({
      recurringTotalCents: cart.recurringTotalCents,
      shippingState: parsed.data.shippingAddress.state,
      shippingAmountCents,
      standTotalCents: cart.totalCents,
      taxSettings,
    }),
  );
  if(parsed.data.marketing){
    if(request.headers.get('origin')!==new URL(request.url).origin)return NextResponse.json({error:'Invalid request origin.'},{status:403});
    const auth=await requireCustomerApi();
    if(auth.session&&auth.session.email.toLowerCase()!==parsed.data.customer.email.toLowerCase())return NextResponse.json({error:'Use your signed-in account email for the subscription.'},{status:403});
    try{await prepareMarketingBuyer(parsed.data.customer.email,parsed.data.customer.name,auth.session?.email);}catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Unable to prepare checkout.'},{status:400});}
    if(cart.checkoutMode==='subscription')return NextResponse.json({error:'Purchase Growth separately from a Multi-Link subscription.'},{status:400});
  }
  if (parsed.data.quotedTotalCents !== undefined && parsed.data.quotedTotalCents !== cart.totalCents + cart.recurringTotalCents + shippingAmountCents + taxAmountCents+(parsed.data.marketing?marketingAmount(parsed.data.marketing):0)) {
    return NextResponse.json({ error: "Pricing or offers changed. Refresh checkout to review your updated total before payment." }, { status: 409 });
  }
  const accountRequired = cart.checkoutMode === "subscription"||Boolean(parsed.data.marketing);
  const customer = {
    ...parsed.data.customer,
    createAccount:
      accountRequired || parsed.data.customer.createAccount === true,
  };

  try {
    const stripeCustomerId = await dependencies.resolveStripeCustomerId({
      request,
      email: customer.email,
      stripeMode: stripeConfig.mode,
    });
    logCheckout(
      dependencies.logger,
      "info",
      requestId,
      "stripe_session_create_start",
    );
    const requestOrigin = new URL(request.url).origin;
    const session = await withTimeout(
      dependencies.createStripeSession({
        marketing:parsed.data.marketing,
        cart,
        customer,
        idempotencyKey: `checkout-${parsed.data.checkoutAttemptId}`,
        shippingAddress: parsed.data.shippingAddress,
        siteUrl: dependencies.getSiteUrl(requestOrigin),
        stripeCustomerId,
        stripeMode: stripeConfig.mode,
        shippingSettings,
        taxSettings,
      }),
      dependencies.stripeTimeoutMs,
      "Stripe Checkout Session creation",
    );
    logCheckout(
      dependencies.logger,
      "info",
      requestId,
      "stripe_session_create_success",
      {
        sessionIdPrefix: session.id?.slice(0, 8) ?? "missing",
        hasClientSecret: Boolean(session.client_secret),
      },
    );

    if (!session.id || !session.client_secret) {
      logCheckout(
        dependencies.logger,
        "error",
        requestId,
        "stripe_session_missing_fields",
        {
          hasId: Boolean(session.id),
          hasClientSecret: Boolean(session.client_secret),
        },
      );
      return NextResponse.json(
        { error: "Stripe Checkout Session could not be created." },
        { status: 500 },
      );
    }

    logCheckout(
      dependencies.logger,
      "info",
      requestId,
      "pending_order_create_start",
    );
    await (dependencies.bindBrandedCheckout ?? bindBrandedHostedCheckout)(
      cart.rows,
      session.id,
    );
    const pendingOrder = await withTimeout(
      dependencies.createPendingOrder({
        stripeCheckoutSessionId: session.id,
        rows: cart.rows,
        subtotalCents: cart.totalCents,
        totalCents:
          cart.totalCents +
          cart.recurringTotalCents +
          shippingAmountCents +
          taxAmountCents+(parsed.data.marketing?marketingAmount(parsed.data.marketing):0),
        currency: cart.currency,
        customer,
        shippingAddress: parsed.data.shippingAddress,
        shippingAmountCents,
        shippingMode,
        taxAmountCents,
        taxSettings,
      }),
      dependencies.orderTimeoutMs,
      "Pending order creation",
    );

    if (!pendingOrder.ok) {
      logCheckout(
        dependencies.logger,
        "error",
        requestId,
        "pending_order_create_failed",
        {
          error: pendingOrder.error,
        },
      );
      return NextResponse.json(
        { error: "Order could not be prepared for checkout." },
        { status: 500 },
      );
    }

    logCheckout(
      dependencies.logger,
      "info",
      requestId,
      "pending_order_create_success",
    );
    if (dependencies === checkoutRouteDependencies)
      await linkAnalyticsCheckout(request, session.id).catch(() =>
        console.warn("[analytics] checkout association unavailable"),
      );
    if (dependencies === checkoutRouteDependencies)
      await enrollCheckoutReminder(session.id, parsed.data.reminderConsent, requestIsInternal(request)).catch(() => console.warn("Checkout reminder enrollment unavailable"));
    if (dependencies === checkoutRouteDependencies)
      await enrollReviewOptIn(session.id, parsed.data.reviewConsent, requestIsInternal(request)).catch(() => console.warn("Review opt-in unavailable"));
    return NextResponse.json({
      checkoutMode: "embedded",
      clientSecret: session.client_secret,
      sessionId: session.id,
    });
  } catch (error) {
    if (isCheckoutTimeoutError(error)) {
      logCheckout(dependencies.logger, "error", requestId, "checkout_timeout", {
        label: error.label,
        timeoutMs: error.timeoutMs,
      });
      return NextResponse.json(
        { error: "Stripe Checkout timed out. Please try again." },
        { status: 504 },
      );
    }

    logCheckout(
      dependencies.logger,
      "error",
      requestId,
      "checkout_unhandled_error",
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
    );
    return NextResponse.json(
      { error: "Stripe Checkout could not be started." },
      { status: 500 },
    );
  }
}

const checkoutRouteDependencies: CheckoutRouteDependencies = {
  createPendingOrder: createPendingOrderForCheckout,
  createRequestId: createCheckoutRequestId,
  createStripeSession: async ({
    marketing,
    cart,
    customer,
    idempotencyKey,
    shippingAddress,
    siteUrl,
    stripeCustomerId,
    stripeMode,
    shippingSettings,
    taxSettings,
  }) => {
    const stripe = getStripeClient();
    const params=createCheckoutSessionParams({
        cart,
        customer,
        idempotencyKey,
        shippingAddress,
        siteUrl,
        stripeCustomerId,
        stripeMode,
        shippingSettings,
        taxSettings,
      });
    return marketing?createMarketingCheckout(customer.email,marketing,idempotencyKey,params):stripe.checkout.sessions.create(params,{idempotencyKey});
  },
  getProducts: getCheckoutProducts,
  resolveStripeCustomerId: async ({ request, email, stripeMode }) => {
    try {
      return await findAuthenticatedStripeCustomerIdForCheckout(
        getSupabaseAdmin(),
        request,
        email,
        stripeMode,
      );
    } catch {
      return null;
    }
  },
  getShippingSettings,
  getOffersSettings,
  getTaxSettings,
  getSiteUrl: getCheckoutSiteUrl,
  hasOrderPersistence: hasSupabaseAdminConfig,
  logger: console,
  orderTimeoutMs: STRIPE_CHECKOUT_TIMEOUT_MS,
  stripeTimeoutMs: STRIPE_CHECKOUT_TIMEOUT_MS,
};

function createCheckoutRequestId() {
  try {
    return crypto.randomUUID();
  } catch {
    return `checkout_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

function logCheckout(
  logger: CheckoutRouteLogger,
  level: keyof CheckoutRouteLogger,
  requestId: string,
  stage: string,
  details: Record<string, unknown> = {},
) {
  logger[level]("[checkout]", {
    requestId,
    stage,
    ...details,
  });
}

function getSafeStripeKeyPrefix(value: string | undefined) {
  if (value?.startsWith("sk_test_")) return "sk_test_";
  if (value?.startsWith("sk_live_")) return "sk_live_";
  if (value?.startsWith("pk_test_")) return "pk_test_";
  if (value?.startsWith("pk_live_")) return "pk_live_";
  return "missing_or_invalid";
}
