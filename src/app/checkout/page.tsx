import { getOffersSettings } from "@/lib/offer-settings";
import { getShippingSettings } from "@/lib/shipping-settings";
import { Suspense } from "react";
import { EmbeddedCheckoutClient } from "@/components/checkout/embedded-checkout";
import { validateStripePublicConfig } from "@/lib/stripe-public-config";
import { getTaxSettings } from "@/lib/tax-settings";
import styles from "./checkout.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Checkout",
  description: "Complete your Tap Rater order with secure embedded Stripe checkout."
};

export default async function CheckoutPage() {
  const stripePublicConfig = validateStripePublicConfig();
  const [taxSettings, offers, shippingSettings] = await Promise.all([
    getTaxSettings(), getOffersSettings(), getShippingSettings()
  ]);

  return (
    <main className={`${styles.checkout} bg-soft text-ink`}>
      <section className="tr-container tr-section">
        <Suspense fallback={<div className="tr-card p-8 text-sm font-semibold text-muted">Loading checkout...</div>}>
          <EmbeddedCheckoutClient marketingAvailable={false} offers={offers} shippingSettings={shippingSettings} stripePublicConfig={stripePublicConfig} taxSettings={taxSettings} />
        </Suspense>
      </section>
    </main>
  );
}
