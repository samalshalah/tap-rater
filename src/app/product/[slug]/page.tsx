import { getProductPlatformCopy } from "@/data/product-platform-copy";
import { isMultiLinkIndustry } from "@/lib/multilink-industries";
import { getPublicShippingSettings } from "@/lib/shipping-settings";
import { getPublicOffersSettings } from "@/lib/offer-settings";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { shortProductTitle, productPageHeading } from "@/lib/branded-product-title";
import { ProductDetailsTabs } from "@/components/product/product-details-tabs";
import { ProductCard } from "@/components/product/product-card";
import { ProductHero } from "@/components/product/product-hero";
import { GoogleReviewStandCustomerReviews, GoogleReviewStandValue } from "@/components/product/google-review-stand-value";
import { getPublicBusinessUses } from "@/lib/admin-business-uses";
import { getProductBuyingGuide, getProductBuyingFaqs, resolveProductPageSeo } from "@/lib/product-buying-guide";
import { FaqList } from "@/components/storefront/faq-list";
import { BusinessShowcase, type BusinessScene } from "@/components/storefront/business-showcase";
import { PhoneCollapse } from "@/components/product/phone-collapse";
import { SectionHeader, SectionShell } from "@/components/storefront/section";
import { searchTitle } from "@/lib/metadata-title";
import { getStorefrontProducts, getStorefrontRelatedProducts, getStorefrontProductBySlug } from "@/lib/product-repository";
import { getGalleryImages, getPrimaryProductImage } from "@/lib/product-gallery";
import { formatPrice, getCategoryBySlug } from "@/lib/products";
import {
  getProductHowItWorks,
  getProductPageHighlights,
  getProductSpecifications,
  getReviewDestination
} from "@/lib/product-page-content";
import { absoluteUrl, breadcrumbJsonLd, faqJsonLd, JsonLd, productJsonLd } from "@/lib/seo";
import { getCategoryHref } from "@/lib/category-routes";
import { getLowestPurchasePriceCents } from "@/lib/purchase-options";
import { getCanonicalProductSlug } from "@/lib/product-slug-aliases";
import { GoogleReviewStandGuideLinks, StandGuideLinks } from "@/components/storefront/google-review-stand-guide-links";
import { defaultSocialImage } from "@/lib/social-metadata";
import { nfcProductFaqs } from "@/lib/branded-product-description";
import { getPublicProductReviews } from "@/lib/product-reviews";

export const dynamic = "force-dynamic";
export const dynamicParams = true;
export const revalidate = 0;

type ProductPageProps = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;

  if (slug === "multi-link-stand") {
    permanentRedirect("/multi-link");
  }

  const canonicalSlug = getCanonicalProductSlug(slug);
  const product = await getStorefrontProductBySlug(canonicalSlug);

  if (!product) {
    return { title: "Product Not Found" };
  }

  const seo = resolveProductPageSeo(product);
  const selectedImage = getPrimaryProductImage(product);
  const images = selectedImage
    ? [{ url: absoluteUrl(selectedImage.src), alt: selectedImage.alt || product.title }]
    : [defaultSocialImage];

  return {
    title: searchTitle(seo.title),
    description: seo.description,
    keywords: product.searchKeywords,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: `/product/${product.slug}`,
      images
    },
    twitter: {
      card: "summary_large_image",
      title: seo.title,
      description: seo.description,
      images
    }
  };
}

export default async function ProductPage({ params, searchParams }: ProductPageProps) {
  const { slug } = await params;
  const query = await searchParams;
  const design = Array.isArray(query?.design) ? query.design[0] : query?.design;
  const initialOptionId = "branded_qr_direct";
  const addon = Array.isArray(query?.addon) ? query.addon[0] : query?.addon;
  const initialLinkExperience = addon === "multilink" ? "multilink" as const : "direct" as const;
  // Coming from a business page: Multi-Link setup starts with that business's links.
  const businessParam = Array.isArray(query?.business) ? query.business[0] : query?.business;
  const initialBusiness = isMultiLinkIndustry(businessParam) ? businessParam : undefined;

  if (slug === "multi-link-stand") {
    permanentRedirect("/multi-link");
  }

  const canonicalSlug = getCanonicalProductSlug(slug);

  if (canonicalSlug !== slug || design === "standard") {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query ?? {})) {
      for (const item of Array.isArray(value) ? value : value ? [value] : []) params.append(key, item);
    }
    if (design === "standard") params.set("design", "branded");
    permanentRedirect(`/product/${canonicalSlug}${params.size ? `?${params}` : ""}`);
  }

  const product = await getStorefrontProductBySlug(canonicalSlug);

  if (!product) {
    notFound();
  }

  const [offers, shipping, businesses, catalog, customerReviews] = await Promise.all([
    getPublicOffersSettings().catch(() => null), getPublicShippingSettings(), getPublicBusinessUses(),
    getStorefrontProducts(), getPublicProductReviews(product.slug)
  ]);
  const linkedBusinesses = businesses.filter((item) => item.productSlugs.includes(product.slug));
  const businessScenes: BusinessScene[] = linkedBusinesses.flatMap((item) => {
    const src = item.bannerImageUrl || item.imageUrl;
    return src ? [{ slug: item.slug, title: item.title, body: "", image: { src, alt: `Tap Rater stand in ${item.title.toLowerCase()}` } }] : [];
  });
  const relatedProducts = getStorefrontRelatedProducts(product, catalog, 5, linkedBusinesses.map((item) => item.productSlugs));
  const galleries = Object.fromEntries((["standard_direct", "branded_qr_direct", "hosted_multilink"] as const).map(id => [id, getGalleryImages(product, id)]));
  const category = getCategoryBySlug(product.categorySlug);
  // Keep merchant-authored details; the generic feature cards repeat the hero and setup guide.
  const highlights = product.keyFeatures?.length ? getProductPageHighlights(product) : [];
  const howItWorks = getProductHowItWorks(product);
  const specifications = getProductSpecifications(product);
  const destination = getReviewDestination(product);
  const fromPrice = formatPrice(getLowestPurchasePriceCents(product)).replace(".00", "");
  const productFaqs = product.catalogManaged ? product.productFaqs ?? [] : [...getProductBuyingFaqs(product).filter(({ question }) =>
    !question.startsWith("How does ") &&
    !/\bstandard\b/i.test(question) &&
    question !== "Do customers need a special app to tap the stand?" &&
    question !== "Does this require a subscription?" &&
    question !== "Which design includes a printed QR code?"
  ), ...nfcProductFaqs];
  const buyingGuide = getProductBuyingGuide(product);
  const standName = shortProductTitle(product.title).replace(/^Custom /, "");
  const standArticle = /^(?:[AEIOU]|X\b)/i.test(standName) ? "an" : "a";
  // The intro at the top already shows the first sentence; don't repeat it in "How the stand works".
  const introFirstSentence = product.shortDescription?.trim().split(/(?<=\.)\s+/)[0];
  const bodyDescription = introFirstSentence && product.description?.startsWith(introFirstSentence)
    ? product.description.slice(introFirstSentence.length).trimStart() || product.description
    : product.description;
  const platformCopy = getProductPlatformCopy(product.slug);
  const primaryImage = getPrimaryProductImage(product);

  return (
    <main className="tr-public-shell text-ink">
      <JsonLd data={productJsonLd(product, { offers, shipping, reviews: customerReviews })} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebPage", url: absoluteUrl(`/product/${product.slug}`), ...(primaryImage ? { primaryImageOfPage: absoluteUrl(primaryImage.src) } : {}) }} />
      <JsonLd data={breadcrumbJsonLd([
        { name: "Shop", href: "/shop" },
        ...(category ? [{ name: category.title, href: getCategoryHref(category.slug) }] : []),
        { name: productPageHeading(product.title), href: `/product/${product.slug}` }
      ])} />
      <JsonLd data={faqJsonLd(productFaqs)} />

      <SectionShell id="stand-setup" spacing="compact" className="scroll-mt-24 py-6 sm:py-8 lg:py-14">
        <ProductHero galleries={galleries} shipping={shipping} offers={offers} key={`${product.slug}:${initialOptionId ?? "default"}:${initialLinkExperience}:${initialBusiness ?? ""}`} initialLinkExperience={initialLinkExperience} initialBusiness={initialBusiness} product={product} category={category} destination={destination} fromPrice={fromPrice} initialOptionId={initialOptionId} introduction={buyingGuide?.introduction} />
      </SectionShell>

      {highlights.length > 0 || specifications.length > 0 || !buyingGuide ? <SectionShell tone="soft" spacing="compact">
        <ProductDetailsTabs
          highlights={highlights}
          howItWorks={howItWorks}
          specifications={specifications}
        />
      </SectionShell> : null}

      <SectionShell spacing="compact"><div className="tr-container-narrow">
        <h2 className="tr-section-title">How the {standName} works</h2>
        <PhoneCollapse label="Read more about this stand">
          <p className="tr-body mt-4 whitespace-pre-line">{bodyDescription}</p>
          {platformCopy ? <>
            <h3 className="text-lg font-semibold text-ink mt-6">Who uses {standArticle} {standName}</h3>
            <p className="tr-body-sm mt-2">{platformCopy.audience}</p>
            <h3 className="text-lg font-semibold text-ink mt-5">Where to place your {standName}</h3>
            <p className="tr-body-sm mt-2">{platformCopy.placement}</p>
          </> : null}
        </PhoneCollapse>
        {platformCopy?.setup ? <>
          <h3 className="text-lg font-semibold text-ink mt-6">{platformCopy.setup.heading}</h3>
          <p className="tr-body-sm mt-2">{platformCopy.setup.instructions}</p>
          <Link href={platformCopy.setup.businessHref} className="tr-editorial-link mt-4">{platformCopy.setup.businessLabel}</Link>
        </> : null}
        {product.slug === "google-review-stand" ? <>
          <h3 className="text-lg font-semibold text-ink mt-6">NFC tap and QR code on one Google review stand</h3>
          <p className="tr-body-sm mt-2">At checkout, customers can hold an unlocked NFC phone near the stand. Across a wide reception desk, they can scan the printed QR code from their side of the counter. Both open the same Google review form. <Link href="/nfc-vs-qr-google-review-stand" className="font-semibold text-brand underline underline-offset-4">Compare NFC and QR code review stands</Link>.</p>
          <h3 className="text-lg font-semibold text-ink mt-5">Check your location before printing</h3>
          <p className="tr-body-sm mt-2">Use the <Link href="/google-review-link-generator" className="font-semibold text-brand underline underline-offset-4">free Google review link generator</Link> to find your business by name and city. Match the street address, open the link on your phone and confirm the business name on the review form. Paste that link into your stand setup and preview your logo before payment.</p>
          <GoogleReviewStandGuideLinks />
        </> : <StandGuideLinks slug={product.slug} standName={standName} />}
      </div></SectionShell>

      {businessScenes.length ? <SectionShell tone="soft" spacing="compact">
        <div className="tr-container">
          <SectionHeader align="left" eyebrow="Shop by business" title={`Where to use your ${standName}`} cta={{ href: "/business", label: "All businesses" }} />
          <div className="mt-6"><BusinessShowcase scenes={businessScenes} compact /></div>
        </div>
      </SectionShell> : null}

      {product.slug === "google-review-stand" ? <>
        <GoogleReviewStandValue price={fromPrice} />
          <GoogleReviewStandCustomerReviews data={customerReviews} />
      </> : null}
      {product.slug === "yelp-review-stand" ? <GoogleReviewStandValue price={fromPrice} platform="yelp" /> : null}

      <SectionShell spacing="default">
        <div className="tr-container">
          <SectionHeader align="left" title={`${standName} questions & answers`} />
          <FaqList faqs={productFaqs} className="mt-7 grid max-w-4xl gap-3" />
          {product.slug === "google-review-stand" ? <p className="tr-body-sm mt-5">Ordering for several branches? <Link href="/bulk-orders" className="font-semibold text-brand underline underline-offset-4">Plan a bulk order</Link> with a separate Google review link for each location.</p> : null}
          {product.slug === "instagram-follow-stand" ? <p className="tr-body-sm mt-5">Need help with the destination? <Link href="/guides/instagram-qr-code-for-business" className="font-semibold text-brand underline underline-offset-4">Find your Instagram QR code and set up your follow invitation</Link>.</p> : null}
        </div>
      </SectionShell>

      {relatedProducts.length > 0 ? (
        <SectionShell tone="soft" spacing="default">
          <div className="tr-container">
            <SectionHeader
              eyebrow="More stands"
              title="More custom NFC stands for your business"
              cta={{ href: "/shop", label: "View all stands" }}
            />
            <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-5">
              {relatedProducts.slice(0, 5).map((relatedProduct) => (
                <ProductCard key={relatedProduct.slug} product={relatedProduct} />
              ))}
            </div>
          </div>
        </SectionShell>
      ) : null}
    </main>
  );
}
