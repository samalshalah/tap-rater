import { getOffersSettings } from "@/lib/offer-settings";
import { quoteOffers, offerShippingSettings } from "@/lib/offers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getStripeModeSafe, validateCheckoutCart } from "@/lib/checkout";
import { hasSupabaseAdminConfig } from "@/lib/db";
import { provisionManualCustomerAccountFromOrder } from "@/lib/hosted-subscription-provisioning";
import { createManualPendingOrderForCheckout } from "@/lib/orders";
import { getCheckoutProducts } from "@/lib/product-repository";
import { checkPublicRateLimit, rateLimitResponse } from "@/lib/public-rate-limit";
import { getCheckoutShippingAmountCents, getCheckoutShippingMode, getShippingSettings } from "@/lib/shipping-settings";
import { countStands } from "@/lib/shipping-rules";
import { checkoutCartSchema } from "@/lib/validators";

const manualCheckoutSchema = checkoutCartSchema.extend({
  customer: z.object({
    email: z.string().trim().email().max(180),
    name: z.string().trim().max(160).optional()
  })
});

export async function POST(request: Request) {
  const rateLimit = await checkPublicRateLimit(request, "manual-checkout", "PUBLIC_CHECKOUT_RATE_LIMITER");
  if (rateLimit.limited) return rateLimitResponse();

  if (getStripeModeSafe() === "live") {
    return NextResponse.json({ error: "Manual checkout is disabled while live Stripe checkout is active." }, { status: 403 });
  }

  if (!hasSupabaseAdminConfig()) {
    return NextResponse.json({ error: "Database order persistence is required before checkout can be used." }, { status: 503 });
  }

  const parsed = manualCheckoutSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Order details are invalid. Enter a valid email and review the cart." }, { status: 400 });
  }

  const [products, baseShipping, offers] = await Promise.all([getCheckoutProducts(), getShippingSettings(), getOffersSettings()]);
  const shippingSettings = offerShippingSettings(baseShipping, offers);
  const cart = validateCheckoutCart(parsed.data.items, products);
  if (!cart.ok) {
    return NextResponse.json({ error: cart.message, reason: cart.reason }, { status: 400 });
  }
  if (cart.rows.some((row) => row.optionId === "branded_qr_direct")) {
    return NextResponse.json({ error: "This stand needs approved artwork. Please use the card checkout." }, { status: 409 });
  }

  const promotion = quoteOffers(cart.rows.map(row => ({ ...row, recurring: row.destinationMode === "HOSTED" })), offers);
  cart.rows = cart.rows.map((row, i) => ({ ...row, lineSubtotalCents: row.lineSubtotalCents - promotion.lineDiscounts[i], ...(promotion.lineDiscounts[i] ? { discountCents: promotion.lineDiscounts[i], offerId: promotion.offerId!, offerLabel: promotion.label! } : {}) }));
  cart.totalCents = promotion.subtotalCents;
  const shippingAmountCents = getCheckoutShippingAmountCents(shippingSettings, cart.totalCents, countStands(cart.rows));
  const shippingMode = getCheckoutShippingMode(shippingSettings, cart.totalCents, countStands(cart.rows));
  const result = await createManualPendingOrderForCheckout({
    rows: cart.rows,
    subtotalCents: cart.totalCents,
    totalCents: cart.totalCents + shippingAmountCents,
    currency: cart.currency,
    customerEmail: parsed.data.customer.email,
    customerName: parsed.data.customer.name,
    shippingAmountCents,
    shippingMode
  });

  if (!result.ok) {
    return NextResponse.json({ error: "Order could not be submitted." }, { status: 500 });
  }

  const provisioning = await provisionManualCustomerAccountFromOrder({
    order: result.order,
    siteUrl: new URL(request.url).origin
  });

  if (!provisioning.ok) {
    console.warn("[manual-checkout] post_order_provisioning_failed", {
      orderReference: result.orderReference,
      orderId: result.orderId,
      reason: provisioning.error
    });

    return NextResponse.json({
      checkoutMode: "manual",
      orderReference: result.orderReference,
      orderId: result.orderId,
      accountProvisioned: false,
      hostedProvisioned: false,
      provisioningWarning: "Order was submitted. Tap Rater will finish account setup during review."
    });
  }

  return NextResponse.json({
    checkoutMode: "manual",
    orderReference: result.orderReference,
    orderId: result.orderId,
    accountProvisioned: provisioning.accountProvisioned,
    hostedProvisioned: provisioning.hostedProvisioned,
    hostedPageUrl: provisioning.hostedPageUrl
  });
}
