import type { OffersSettings } from "./offers";

// Temporary owner-requested pause. Keep the existing unconditional shipping policy.
// This shared server policy covers displayed prices and payment-session pricing.
export function pauseAutomaticOffers(settings: OffersSettings): OffersSettings {
  return {
    ...settings,
    enabled: false,
    second: { ...settings.second, enabled: false },
    bundle3: { ...settings.bundle3, enabled: false },
    bundle5: { ...settings.bundle5, enabled: false },
    upgrade: { ...settings.upgrade, enabled: false },
    shipping: { ...settings.shipping, enabled: false },
  };
}
