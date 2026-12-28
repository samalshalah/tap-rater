import Link from "next/link";
import type { Metadata } from "next";
import { PageHero, SectionShell } from "@/components/storefront/section";
import { getStorefrontProducts } from "@/lib/product-repository";
import { getProductPurchaseOptions } from "@/lib/purchase-options";
import { getOffersSettings } from "@/lib/offer-settings";
import { getShippingSettings } from "@/lib/shipping-settings";
import { brandedStandCatalogHref } from "@/lib/category-routes";
import { singleStandPrice } from "@/lib/offers";
import { formatPrice } from "@/lib/products";
import { hostedMultiLinkServiceAddon } from "@/lib/service-addons";
import { breadcrumbJsonLd, JsonLd } from "@/lib/seo";
import { ProductOffers } from "@/components/product/product-offers";
export const metadata: Metadata = {
  title: "NFC Stand Pricing | Custom Logo, NFC & QR Code",
  description:
    "Custom NFC and QR code stands with your logo are $39 each. U.S. shipping is $6.99, free on 3 or more stands. Add Multi-Link for $9.99 a month.",
  alternates: { canonical: "/pricing" },
};
export default async function PricingPage() {
  const [products, offers, shipping] = await Promise.all([
    getStorefrontProducts(),
    getOffersSettings(),
    getShippingSettings(),
  ]);
  const minimum = (id: string) => {
    const prices = products
      .filter((p) => p.checkoutMode === "buy_now")
      .flatMap((p) =>
        getProductPurchaseOptions(p)
          .filter((o) => o.id === id)
          .map((o) => singleStandPrice(p.slug, o.id, o.priceCents, offers)),
      );
    return prices.length
      ? `${formatPrice(Math.min(...prices))}`
      : "See product options";
  };
  const prices = [
    [
      "Custom Logo + QR",
      minimum("branded_qr_direct"),
      "Your logo and a printed QR code alongside NFC. Review and approve your artwork preview before payment.",
      brandedStandCatalogHref,
    ],
    [
      "Optional Multi-Link",
      `${formatPrice(hostedMultiLinkServiceAddon.monthlyPriceCents)}/month`,
      `An editable hosted Tap Rater page with up to ${hostedMultiLinkServiceAddon.maxLinks} links. The physical stand is purchased separately. Hosting is optional.`,
      "/multi-link",
    ],
  ];
  return (
    <main className="tr-public-shell text-ink">
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", href: "/" }, { name: "Pricing", href: "/pricing" }])} />
      <PageHero
        eyebrow="Pricing"
        title="Choose the design and service you need."
        body="Every stand is a one-time purchase and comes with your logo, NFC and a printed QR code. Add Multi-Link if you want one stand to open several links."
      />
      <SectionShell tone="soft" spacing="compact">
        <div className="tr-container tr-mobile-card-grid grid gap-4 md:grid-cols-2">
          {prices.map(([title, price, body, href]) => (
            <article key={title} className="tr-card flex flex-col gap-4 p-5">
              <h2 className="tr-card-title">{title}</h2>
              <p className="text-2xl font-semibold">{price}</p>
              <p className="tr-body-sm">{body}</p>
              <Link href={href} className="tr-button-primary mt-auto w-fit">
                View options
              </Link>
            </article>
          ))}
        </div>
      </SectionShell>
      <SectionShell spacing="compact">
        <div className="tr-container-narrow">
          <h2 className="tr-section-title">Ordering several stands?</h2>
          <p className="tr-body mt-4">
            Mix products for different counters or business locations. For branch-specific artwork and links, <Link href="/bulk-orders" className="text-brand underline">request a bulk NFC stand quote</Link>.
          </p>
          <div className="mt-5">
            <ProductOffers settings={offers} shipping={shipping} />
          </div>
          <nav className="mt-5 flex flex-wrap gap-5 text-brand underline">
            <Link href="/stand-bundles">Stands for multiple counters</Link>
            <Link href="/shipping">Shipping details</Link>
            <Link href="/refund-policy">Returns and order changes</Link>
          </nav>
          <h2 className="tr-section-title mt-8">
            What does a stand include?
          </h2>
          <p className="tr-body mt-4">
            A physical stand configured with the destination supplied during
            checkout. Your logo, NFC and a QR code are included. Both NFC and QR open the same destination. Website, booking and social services at that
            destination remain managed by their own provider. To offer several destinations, <Link href="/multi-link/demo" className="text-brand underline">preview a Multi-Link page</Link>.{" "}
            Applicable taxes and any available
            international shipping charges appear at checkout.
          </p>
          <p className="tr-body mt-4">
            For work outside the available product options,{" "}
            <Link href="/contact-us" className="text-brand underline">
              request a custom quote
            </Link>{" "}
            before ordering.
          </p>
        </div>
      </SectionShell>
    </main>
  );
}
