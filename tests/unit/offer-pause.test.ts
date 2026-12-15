import { describe, expect, it } from "vitest";
import { defaultOffers, quoteOffers, offerShippingSettings } from "@/lib/offers";
import { pauseAutomaticOffers } from "@/lib/offer-pause";

describe("temporary automatic offer pause", () => {
  it.each([1, 2, 3, 5, 10])("charges the regular price for %i stands", quantity => {
    const settings = pauseAutomaticOffers(defaultOffers);
    const quote = quoteOffers([{ productId: "google-review-stand", optionId: "branded_qr_direct", quantity, unitAmountCents: 4900 }], settings);
    expect(quote.discountCents).toBe(0);
    expect(quote.subtotalCents).toBe(quantity * 4900);
    expect(defaultOffers.enabled).toBe(true);
  });
  it("removes country-wide free shipping and promotional thresholds", () => {
    const settings = pauseAutomaticOffers({ ...defaultOffers, shipping: { ...defaultOffers.shipping, freeCountryCodes: ["US"] } });
    expect(offerShippingSettings({ shippingMode: "flat" }, settings, "US")).toMatchObject({shippingMode:"flat",freeShippingThresholdCents:null});
    expect(offerShippingSettings({ shippingMode: "flat" }, settings, "CA")).toMatchObject({shippingMode:"flat",freeShippingThresholdCents:null});
  });
});
