import { singleStandPrice, offerShippingSettings, defaultOffers, type OffersSettings } from "@/lib/offers";
import { businessAddress } from "@/lib/business-address";
import { socialProfiles } from "@/lib/social-profiles";
import { resolveCheckoutShippingRule } from "@/lib/shipping-rules";
import type { ShippingSettingsInput } from "@/lib/shipping-settings";
import type { MigratedProduct } from "@/data/migrated-products";
import { generateProductVariantSku, getConfiguredUnitPriceCents, getDefaultProductColor, getDefaultPurchasableProductSize, getProductBaseSku } from "@/lib/product-model";
import { resolveProductPageSeo } from "@/lib/product-buying-guide";
import { getProductPurchaseOptions } from "@/lib/purchase-options";
import { getProductPhotoUrls } from "@/lib/product-gallery";
import { getPublicSiteUrl } from "@/lib/public-site-url";
import { productPageHeading } from "@/lib/branded-product-title";
import { usDeliveryEstimate } from "@/lib/delivery-estimates";
import { productReviewJsonLd, type PublicProductReviews } from "@/lib/product-review-shared";

const siteUrl = getPublicSiteUrl();

export function absoluteUrl(path: string) {
  return new URL(path, siteUrl).toString();
}

/** Main photo first, then the rest of the product page gallery (no placeholders or data URLs). */
function productImageUrls(product: MigratedProduct) {
  return getProductPhotoUrls(product).map((src) => absoluteUrl(src));
}

export function productJsonLd(product: MigratedProduct, context?: { offers?: OffersSettings | null; shipping?: ShippingSettingsInput; reviews?: PublicProductReviews }) {
  const seo = resolveProductPageSeo(product);
  const url = absoluteUrl(`/product/${product.slug}`);
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: productPageHeading(product.title),
    url,
    description: seo.description,
    sku: getProductBaseSku(product),
    brand: {
      "@type": "Brand",
      name: "Tap Rater"
    },
    ...(productImageUrls(product).length ? { image: productImageUrls(product) } : {})
  };

  if (product.checkoutMode !== "buy_now") return data;

  const size = getDefaultPurchasableProductSize(product);
  const color = getDefaultProductColor(product);
  const selection = { sizeCode: size?.code, colorCode: color?.code };
  const variants = getProductPurchaseOptions(product).flatMap((option) => {
    const price = getConfiguredUnitPriceCents(product, option, selection);
    if (price === null || !Number.isFinite(price) || price < 0 || option.requiresSubscription) return [];
    const effectivePrice = singleStandPrice(product.slug, option.id, price, context?.offers);
    const shippingDetails = context?.shipping && context.shipping.shippingMode !== "manual"
      ? context.shipping.allowedCountryCodes.map((country) => ({
          "@type": "OfferShippingDetails",
          shippingDestination: { "@type": "DefinedRegion", addressCountry: country },
          ...(country === "US" ? { deliveryTime: usDeliveryEstimate.structuredData } : {}),
          shippingRate: { "@type": "MonetaryAmount", currency: "USD", value: (resolveCheckoutShippingRule(effectivePrice, offerShippingSettings(context.shipping!, context.offers ?? defaultOffers, country)).amountCents / 100).toFixed(2) }
        })) : undefined;
    const branded = option.id === "branded_qr_direct";
    const variantUrl = `${url}?design=branded`;
    return [{
      "@type": "Product",
      "@id": `${url}#${option.id}`,
      name: `${product.title} - ${option.label}`,
      description: option.summary,
      sku: generateProductVariantSku(product, { ...selection, purchaseOptionId: option.id }),
      url: variantUrl,
      ...(productImageUrls(product).length ? { image: productImageUrls(product) } : {}),
      brand: data.brand,
      additionalProperty: [{ "@type": "PropertyValue", name: "Design", value: "Custom Logo + QR" }],
      offers: {
        "@type": "Offer",
        url: variantUrl,
        priceCurrency: "USD",
        price: (effectivePrice / 100).toFixed(2),
        ...(shippingDetails?.length ? { shippingDetails } : {}),
        hasMerchantReturnPolicy: {
          "@type": "MerchantReturnPolicy",
          applicableCountry: context?.shipping?.allowedCountryCodes ?? ["US"],
          merchantReturnLink: absoluteUrl("/refund-policy"),
          returnPolicyCategory: branded
            ? "https://schema.org/MerchantReturnNotPermitted"
            : "https://schema.org/MerchantReturnFiniteReturnWindow",
          ...(!branded ? {
            merchantReturnDays: 30,
            returnMethod: "https://schema.org/ReturnByMail",
            returnFees: "https://schema.org/ReturnFeesCustomerResponsibility"
          } : {})
        },
        availability: product.isActive && product.stockStatus === "instock" && product.status !== "draft" && product.status !== "archived"
          ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition"
      }
    }];
  });
  if (variants.length === 0) return data;
  if (variants.length === 1) return { "@context": "https://schema.org", ...variants[0], name: productPageHeading(product.title), description: seo.description, url, ...productReviewJsonLd(context?.reviews) };

  // Customization is not a size/color variant; do not invent a Google variesBy property.
  const { sku: _sku, ...group } = data;
  return { ...group, "@type": "ProductGroup", "@id": `${url}#product-group`, productGroupID: getProductBaseSku(product), hasVariant: variants };
}

export function breadcrumbJsonLd(items: Array<{ name: string; href: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem", position: index + 1, name: item.name, item: absoluteUrl(item.href)
    }))
  };
}

/** A listing page (shop, category, business index) and the pages it lists, in display order. */
export function itemListJsonLd(name: string, href: string, items: Array<{ name: string; href: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    url: absoluteUrl(href),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, url: absoluteUrl(item.href) }))
    }
  };
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Tap Rater",
    url: siteUrl,
    logo: absoluteUrl("/uploads/brand/tap-rater-logo.png"),
    email: "support@taprater.com",
    address: {
      "@type": "PostalAddress",
      streetAddress: `${businessAddress.street}, ${businessAddress.unit}`,
      addressLocality: businessAddress.city,
      addressRegion: businessAddress.region,
      postalCode: businessAddress.postalCode,
      addressCountry: businessAddress.country
    },
    sameAs: socialProfiles.map(({ href }) => href)
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Tap Rater",
    url: siteUrl,
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteUrl}/shop?q={search_term_string}`,
      "query-input": "required name=search_term_string"
    }
  };
}

export function faqJsonLd(faqs: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer
      }
    }))
  };
}

export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c")
      }}
    />
  );
}
