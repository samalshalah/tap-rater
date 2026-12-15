import type { OffersSettings } from "./offers";

// Owner-requested pause: no automatic discounts or bundles, and no country-wide free shipping.
// Shipping is $6.99 flat, free on 3+ stands (shipping-rules.ts), whatever the saved Offers say.
// This shared server policy covers displayed prices and payment-session pricing.
export function pauseAutomaticOffers(settings: OffersSettings): OffersSettings {
  return {
    ...settings,
    enabled: false,
    second: { ...settings.second, enabled: false },
    bundle3: { ...settings.bundle3, enabled: false },
    bundle5: { ...settings.bundle5, enabled: false },
    upgrade: { ...settings.upgrade, enabled: false },
    shipping: { ...settings.shipping, enabled: false, freeCountryCodes: [] },
  };
}
