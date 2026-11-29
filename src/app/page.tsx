import { getOffersSettings } from "@/lib/offer-settings";
import type { Metadata } from "next";
import { HomepageLayout } from "@/components/storefront/homepage-layout";
import { getStorefrontProducts } from "@/lib/product-repository";
import { getPublicBusinessUses } from "@/lib/admin-business-uses";
import { JsonLd, organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { getHomepageThemeContent } from "@/lib/website-content";
import { defaultSocialImage } from "@/lib/social-metadata";

export const metadata: Metadata = {
  title: "Custom NFC Stands, Multi-Link & Google Reviews | Tap Rater",
  description: "Explore Custom NFC Stands, editable Multi-Link pages and Google Reviews Management. Connect customers and prepare thoughtful review replies.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Tap Rater | Custom NFC Stands, Multi-Link & Google Reviews",
    description: "Explore Custom NFC Stands, editable Multi-Link pages and Google Reviews Management. Connect customers and prepare thoughtful review replies.",
    url: "/",
    images: [defaultSocialImage]
  }
};

export default async function HomePage() {
  const [content, products, businessUses, offers] = await Promise.all([getHomepageThemeContent(), getStorefrontProducts(), getPublicBusinessUses(), getOffersSettings()]);
  return <div className="tr-homepage text-ink">
    <JsonLd data={organizationJsonLd()} />
    <JsonLd data={websiteJsonLd()} />
    <HomepageLayout offers={offers} content={content} products={products} businessUses={businessUses} />
  </div>;
}
