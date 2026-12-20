import { getOffersSettings } from "@/lib/offer-settings";
import { getShippingSettings } from "@/lib/shipping-settings";
import { CartTable } from "@/components/cart/cart-table";
import styles from "../checkout/checkout.module.css";
import { getStripeModeSafe } from "@/lib/checkout";
import { validateStripePublicConfig } from "@/lib/stripe-public-config";
import { getTaxSettings } from "@/lib/tax-settings";

export const metadata = { title: 'Cart', robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function CartPage() {
  const stripeMode = getStripeModeSafe() === "live" ? "live" : "test";
  const stripeCheckoutEnabled = validateStripePublicConfig().ok;
  const manualCheckoutEnabled = process.env.TAP_RATER_ENABLE_MANUAL_CHECKOUT === "true";
  const taxSettings = await getTaxSettings();
  const [offers, shippingSettings] = await Promise.all([getOffersSettings(), getShippingSettings()]);

  return (
    <main className={`${styles.checkout} text-ink`}>
      <section className="tr-container py-6 sm:py-8">
        <h1 className="mb-5 text-2xl font-medium">Your cart</h1>
          <CartTable offers={offers} shippingSettings={shippingSettings}
            manualCheckoutEnabled={manualCheckoutEnabled}
            stripeMode={stripeMode}
            stripeCheckoutEnabled={stripeCheckoutEnabled}
            taxSettings={taxSettings}
          />
      </section>
    </main>
  );
}
