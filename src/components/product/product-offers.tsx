import { freeShippingCountries,thresholdShippingCountries,offerIsActive, type OffersSettings } from "@/lib/offers";
import { formatPrice } from "@/lib/format-price";
import { shippingPolicyText, type CheckoutShippingRuleSettings } from "@/lib/shipping-rules";
export function ProductOffers({
  productId = "",
  branded = true,
  settings,
  shipping,
}: {
  productId?: string;
  branded?: boolean;
  settings: OffersSettings | null;
  shipping?: CheckoutShippingRuleSettings | null;
}) {
  if (!settings) return null;
  const now = Date.now();
  const eligible =
    settings.enabled && !settings.excludedProducts.includes(productId);
  const second = eligible && offerIsActive(settings.second, now);
  const bundle = eligible && (offerIsActive(settings.bundle3, now) || offerIsActive(settings.bundle5, now));
  const upgrade = eligible && branded && offerIsActive(settings.upgrade, now);
  const hasDiscounts = second || bundle || upgrade;
  return (
    <div className="tr-container my-4">
      <aside className="rounded-xl border border-brand/20 bg-brand/5 p-4 text-sm space-y-2">
        <p className="font-semibold">{hasDiscounts ? "Automatic stand offers" : "Shipping"}</p>
        {second && (
          <p>
            Buy two eligible stands and save {settings.second.percent}% on one
            lower-priced stand. Mix products to cover more counters.
          </p>
        )}
        {bundle && (
            <p>
              Bundle savings on{" "}
              {offerIsActive(settings.bundle3, now) ? "3+" : "5+"} eligible
              stands. Mix custom designs for different destinations.
            </p>
          )}
        {upgrade && (
          <p>
            Save {formatPrice(settings.upgrade.savingCents)} on your custom stand{" "}
            per stand when it is your best offer.
          </p>
        )}
        {freeShippingCountries(settings).length>0
          ? <p>Free shipping on {freeShippingCountries(settings).join(", ")} orders. No minimum.</p>
          : <p>{shippingPolicyText(shipping)}</p>}
        {settings.shipping.enabled && thresholdShippingCountries(settings).length>0 && (
          <p>
            Free shipping at {formatPrice(settings.shipping.thresholdCents)}{" "}
            after discounts ({thresholdShippingCountries(settings).join(", ")}).
          </p>
        )}
        {hasDiscounts && (
          <p className="text-muted">
            Your best eligible discount is applied in the cart. Offers do not
            combine. Hosted subscriptions and custom quotes are excluded.
          </p>
        )}
      </aside>
    </div>
  );
}
