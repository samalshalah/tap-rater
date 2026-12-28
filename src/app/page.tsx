import type { Metadata } from "next";
import { HomepageLayout } from "@/components/storefront/homepage-layout";
import { getStorefrontProducts } from "@/lib/product-repository";
import { getPublicBusinessUses } from "@/lib/admin-business-uses";
import { JsonLd, organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { getHomepageThemeContent } from "@/lib/website-content";
import { defaultSocialImage } from "@/lib/social-metadata";

// The price is typed in: update it here if the stand price changes.
const description = "Custom NFC and QR code stands with your logo, $39 each. Customers tap or scan to review, book or see your menu. Free U.S. shipping on 3 or more stands.";

export const metadata: Metadata = {
  title: "Custom NFC & QR Code Stands for Business | Tap Rater",
  description,
  alternates: { canonical: "/" },
  openGraph: {
    title: "Custom NFC & QR Code Stands for Business | Tap Rater",
    description,
    url: "/",
    images: [defaultSocialImage]
  }
};

export default async function HomePage() {
  const [content, products, businessUses] = await Promise.all([getHomepageThemeContent(), getStorefrontProducts(), getPublicBusinessUses()]);
  return <main className="tr-homepage text-ink">
    <JsonLd data={organizationJsonLd()} />
    <JsonLd data={websiteJsonLd()} />
    <HomepageLayout content={content} products={products} businessUses={businessUses} />
  </main>;
}
