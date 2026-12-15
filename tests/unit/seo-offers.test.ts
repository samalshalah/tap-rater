import { describe, expect, it } from "vitest";
import { migratedProducts } from "@/data/migrated-products";
import { productJsonLd } from "@/lib/seo";
import { defaultOffers, singleStandPrice } from "@/lib/offers";
import { getDefaultShippingSettings } from "@/lib/shipping-settings";
import { getProductPurchaseOptions } from "@/lib/purchase-options";
const product = migratedProducts.find((p) => p.slug === "google-review-stand")!;
const schema = (
  offers = structuredClone(defaultOffers),
  shipping = getDefaultShippingSettings(),
) => productJsonLd(product, { offers, shipping }) as any;
describe("SEO offer accuracy", () => {
  it("publishes the approved preparation and transit ranges for both US designs only", () => {
    const variants = [schema(defaultOffers, { ...getDefaultShippingSettings(), allowedCountryCodes: ["US", "CA"] })];
    for (const variant of variants) {
      expect(variant.offers.shippingDetails[0].deliveryTime).toMatchObject({
        "@type": "ShippingDeliveryTime",
        handlingTime: { minValue: 1, maxValue: 1, unitCode: "DAY" },
        transitTime: { minValue: 3, maxValue: 5, unitCode: "DAY" },
      });
      expect(variant.offers.shippingDetails[1].deliveryTime).toBeUndefined();
    }
  });
  it("uses eligible single-unit discounts without advertising bulk discounts", () => {
    expect([schema().offers.price]).toEqual([
      "36.00",
    ]);
    expect(
      schema().offers.shippingDetails[0].shippingRate.value,
    ).toBe("6.99");
  });
  it("respects exclusions, disabled and scheduled promotions", () => {
    const offers = structuredClone(defaultOffers);
    offers.excludedProducts = [product.slug];
    expect(schema(offers).offers.price).toBe("39.00");
    offers.excludedProducts = [];
    offers.upgrade.startsAt = "2035-01-01T00:00:00Z";
    expect(
      singleStandPrice(
        product.slug,
        "branded_qr_direct",
        4900,
        offers,
        Date.parse("2026-10-09"),
      ),
    ).toBe(4900);
    offers.enabled = false;
    expect(schema(offers).offers.price).toBe("39.00");
  });
  it("uses destination-specific shipping and never invents manually quoted rates", () => {
    const offers = structuredClone(defaultOffers);
    offers.shipping.thresholdCents = 3000;
    expect(
      schema(offers).offers.shippingDetails[0].shippingRate.value,
    ).toBe("0.00");
    expect(
      schema(defaultOffers).offers.shippingDetails[0].shippingRate.value,
    ).toBe("6.99");
    expect(
      schema(offers, {
        ...getDefaultShippingSettings(),
        shippingMode: "manual",
      }).offers.shippingDetails,
    ).toBeUndefined();
  });
  it("advertises the custom return policy without a standard offer", () => {
    const data = schema();
    expect(data.hasVariant).toBeUndefined();
    expect(data.offers.hasMerchantReturnPolicy.returnPolicyCategory).toBe("https://schema.org/MerchantReturnNotPermitted");
    expect(data.offers.hasMerchantReturnPolicy.merchantReturnDays).toBeUndefined();
  });
  it("repairs legacy Standard QR promises without erasing merchant copy", () => {
    const edited = {
      ...product,
      purchaseOptions: product.purchaseOptions!.map((o) => ({
        ...o,
        description:
          o.optionCode === "standard_direct"
            ? "Ready-made Yelp Review with QR and NFC programmed to the link you provide."
            : o.description,
      })),
    };
    expect(getProductPurchaseOptions(edited)[0].summary).toContain(
      "logo and QR code, with an optional business name",
    );
  });
});
