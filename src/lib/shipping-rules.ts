// Owner policy since 2026-12-15: $6.99 flat shipping, free on orders of 3 or more stands.
export const STANDARD_SHIPPING_CENTS = 699;
export const FREE_SHIPPING_MIN_STANDS = 3;

export type CheckoutShippingRule = {
  mode: "manual" | "free" | "flat";
  amountCents: number;
  displayName: string;
};

export type CheckoutShippingRuleSettings = {
  shippingMode?: "manual" | "free" | "flat";
  flatShippingAmountCents?: number;
  freeShippingThresholdCents?: number | null;
  freeShippingMinStands?: number | null;
};

// Every cart line is a physical stand, so the stand count is the sum of line quantities.
export function countStands(rows: ReadonlyArray<{ quantity: number }>) {
  return rows.reduce((sum, row) => sum + (Number.isFinite(row.quantity) ? Math.max(0, Math.round(row.quantity)) : 0), 0);
}

export function freeShippingMinStands(settings?: CheckoutShippingRuleSettings | null) {
  return settings?.freeShippingMinStands === undefined ? FREE_SHIPPING_MIN_STANDS : settings.freeShippingMinStands;
}

function dollars(cents: number) {
  return `$${(Math.max(0, Math.round(cents)) / 100).toFixed(2)}`;
}

// One customer-facing sentence for product, pricing, bundle and shipping pages.
export function shippingPolicyText(settings?: CheckoutShippingRuleSettings | null) {
  const mode = settings?.shippingMode ?? "flat";
  if (mode === "manual") return "Shipping is reviewed after the order.";
  if (mode === "free") return "Free shipping on supported orders.";
  const flat = dollars(Number.isFinite(settings?.flatShippingAmountCents) ? settings!.flatShippingAmountCents! : STANDARD_SHIPPING_CENTS);
  const minStands = freeShippingMinStands(settings);
  return minStands === null
    ? `U.S. shipping is ${flat} per order.`
    : `U.S. shipping is ${flat} per order, and free on orders of ${minStands} or more stands.`;
}

// Cart nudge: how many more stands until shipping is free, or null when it does not apply.
export function standsUntilFreeShipping(settings: CheckoutShippingRuleSettings | null | undefined, standQuantity: number) {
  if ((settings?.shippingMode ?? "flat") !== "flat") return null;
  const minStands = freeShippingMinStands(settings);
  if (minStands === null) return null;
  return Math.max(0, minStands - Math.max(0, standQuantity));
}

export function resolveCheckoutShippingRule(
  subtotalCents: number,
  settings?: CheckoutShippingRuleSettings,
  standQuantity = 0
): CheckoutShippingRule {
  const normalizedSubtotal = Number.isFinite(subtotalCents) ? Math.max(0, Math.round(subtotalCents)) : 0;
  const shippingMode = settings?.shippingMode ?? "flat";

  if (shippingMode === "manual") {
    return {
      mode: "manual",
      amountCents: 0,
      displayName: "Shipping reviewed after order"
    };
  }

  if (shippingMode === "free") {
    return {
      mode: "free",
      amountCents: 0,
      displayName: "Free shipping"
    };
  }

  const minStands = freeShippingMinStands(settings);
  if (minStands !== null && standQuantity >= minStands) {
    return {
      mode: "free",
      amountCents: 0,
      displayName: `Free shipping on ${minStands}+ stands`
    };
  }

  // A spend threshold applies only when an offer sets one explicitly.
  if (typeof settings?.freeShippingThresholdCents === "number" && normalizedSubtotal >= settings.freeShippingThresholdCents) {
    return {
      mode: "free",
      amountCents: 0,
      displayName: "Free shipping"
    };
  }

  return {
    mode: "flat",
    amountCents: Number.isFinite(settings?.flatShippingAmountCents)
      ? Math.max(0, Math.round(settings?.flatShippingAmountCents ?? STANDARD_SHIPPING_CENTS))
      : STANDARD_SHIPPING_CENTS,
    displayName: "Standard shipping"
  };
}
