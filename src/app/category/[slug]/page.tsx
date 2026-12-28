import { indexableRobots } from "@/lib/social-metadata";
import { MultiLinkDemoVisual } from "@/components/storefront/multi-link-demo-visual";
import { getStandTypeHeroImage } from "@/lib/stand-type-image";
import { customOnlyPublicText } from "@/lib/custom-only-public-content";
import { getCategoryVisual } from "@/lib/storefront-visuals";
import { CategoryBuyingGuide } from "@/components/storefront/category-buying-guide";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { GoogleReviewStandGuideLinks } from "@/components/storefront/google-review-stand-guide-links";
import { ProductCard } from "@/components/product/product-card";
import { CategoryHero } from "@/components/storefront/category-hero";
import { SectionShell } from "@/components/storefront/section";
import { catalogCategories } from "@/data/migrated-products";
import { getPublicStandTypeBySlug, getPublicStandTypes } from "@/lib/admin-stand-types";
import { getStorefrontProducts, getStorefrontProductsByCategory } from "@/lib/product-repository";
import { formatPrice, getCategoryBySlug } from "@/lib/products";
import { searchTitle, withoutSiteTitleSuffix } from "@/lib/metadata-title";
import { categoryToStandTypeSlug, getCategoryHref } from "@/lib/category-routes";
import { breadcrumbJsonLd, itemListJsonLd, JsonLd } from "@/lib/seo";
import { productPageHeading } from "@/lib/branded-product-title";
import { isListedProductSlug } from "@/lib/storefront-redirects";
import { hostedMultiLinkServiceAddon, productSupportsMultiLink } from "@/lib/service-addons";
import { multiLinkDemoImage } from "@/lib/marketing-images";
import { getBusinessUsePageCopy } from "@/lib/business-use-content";
import { lockedStandTypes } from "@/lib/catalog-architecture";

type CategoryPageProps = {
  params: Promise<{ slug: string }>;
};

const legacyMultiLinkCopy = {
  title: "Multi-Link Stand",
  intro: "Add a hosted Multi-Link page to compatible NFC and QR stands.",
  description: "Shop NFC and QR stands that can add a hosted Multi-Link page with up to 20 customer links."
};

// Older stand type text still stored in the database, with its current wording.
const legacyCategoryText: Record<string, string> = {
  "Stands that collect private feedback or survey responses.": "Stands that open your feedback form or survey, so customers can answer on their own phone.",
  "Website and link stands open one direct destination URL. Multi-Link is an optional hosted service add-on for compatible products.": "Each stand opens one link. With Multi-Link, that link is your own page of up to 20 links, like your menu, booking page and social profiles, and you can change them anytime without reprinting the stand."
};
const refreshLegacyText = (text?: string) => text && Object.entries(legacyCategoryText).reduce((current, [before, after]) => current.split(before).join(after), text);

// Stands on these pages open any link, so say what the page is about.
const categoryCardLinkType: Record<string, string> = { appointments: "booking page", feedback: "feedback or review page" };

// Fuller search titles and descriptions, used only while the page still has the default text.
// The H1 stays the shorter category name.
const searchCopy: Partial<Record<string, { title?: string; description?: string }>> = {
  "social-media": {
    title: "NFC Social Media Stands with Your Logo & QR Code",
    description: "Shop custom NFC social media stands with your logo and QR code. Customers tap or scan to follow you on Instagram, TikTok, Facebook, LinkedIn and more."
  },
  menu: { title: "NFC Menu Stands with Your Logo & QR Code" },
  feedback: {
    title: "NFC Feedback & Survey Stands with QR Code",
    description: "Shop NFC feedback stands with your logo and QR code. Customers tap or scan to open your own survey or feedback form on their phone after a visit."
  },
  "website-links": { title: "Multi-Link NFC Stands: Up to 20 Links, One Stand" }
};

const optionsHeading: Partial<Record<string, string>> = {
  "social-media": "Shop social media stands",
  appointments: "Shop appointment and booking stands",
  menu: "Shop menu and info stands",
  feedback: "Shop feedback and survey stands",
  "website-links": "Shop Multi-Link ready stands"
};

const featuredReviewPlatforms = [
  { label: "Google", slug: "google-review-stand" },
  { label: "Yelp", slug: "yelp-review-stand" },
  { label: "Facebook", slug: "facebook-review-stand" },
  { label: "Tripadvisor", slug: "tripadvisor-review-stand" }
];

/** The Multi-Link page lists every stand that can add Multi-Link, the same list as /multi-link. */
async function getCategoryPageProducts(slug: string) {
  return slug === "website-links"
    ? (await getStorefrontProducts()).filter((product) => productSupportsMultiLink(product) && isListedProductSlug(product.slug))
    : getStorefrontProductsByCategory(slug);
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);
  const standType = category ? await getPublicStandTypeBySlug(categoryToStandTypeSlug(category.slug)) : undefined;

  if (!category) {
    return {
      title: "Category Not Found"
    };
  }

  const products = await getCategoryPageProducts(category.slug);
  const isMultiLinkCategory = category.slug === "website-links";
  const configuredTitle = standType?.seoTitle && withoutSiteTitleSuffix(standType.seoTitle);
  let seoTitle = isMultiLinkCategory && configuredTitle === legacyMultiLinkCopy.title
    ? category.seoTitle
    : standType?.seoTitle || category.seoTitle;
  let seoDescription = isMultiLinkCategory && standType?.seoDescription === legacyMultiLinkCopy.description
    ? category.seoDescription
    : standType?.seoDescription || category.seoDescription;

  const fuller = searchCopy[category.slug];
  if (fuller?.title && withoutSiteTitleSuffix(seoTitle) === withoutSiteTitleSuffix(category.seoTitle)) seoTitle = fuller.title;
  if (fuller?.description && seoDescription === category.seoDescription) seoDescription = fuller.description;

  if (category.slug === "reviews") {
    if (withoutSiteTitleSuffix(seoTitle) === withoutSiteTitleSuffix(category.seoTitle)) {
      seoTitle = "Custom NFC Review Stands for Google, Yelp & Facebook";
    }
    if (seoDescription === category.seoDescription) {
      seoDescription = "Compare NFC review stands for Google, Yelp, Facebook and Tripadvisor. Add your logo and QR code, then preview your custom acrylic stand before payment.";
    }
  }

  return {
    title: searchTitle(withoutSiteTitleSuffix(seoTitle)),
    robots: !standType || products.length === 0 ? { index: false, follow: true } : indexableRobots,
    description: seoDescription,
    alternates: {
      canonical: getCategoryHref(category.slug)
    },
    openGraph: {
      title: seoTitle,
      description: seoDescription,
      url: getCategoryHref(category.slug),
      images: [{
        // Older stand type images were retired; map them to current photos so shared links show a picture.
        url: customOnlyPublicText(standType?.bannerImageUrl || standType?.imageUrl || getCategoryVisual(category).src),
        alt: standType?.title || category.title
      }]
    }
  };
}

export function generateStaticParams() {
  return catalogCategories.flatMap((category) => [category.slug, ...(category.aliases ?? [])].map((slug) => ({ slug })));
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);

  if (!category) {
    notFound();
  }

  if (`/category/${slug}` !== getCategoryHref(category.slug)) {
    permanentRedirect(getCategoryHref(category.slug));
  }

  const [products, publicStandTypes] = await Promise.all([
    getCategoryPageProducts(category.slug),
    getPublicStandTypes()
  ]);
  const activeStandType = publicStandTypes.find((standType) => standType.slug === categoryToStandTypeSlug(category.slug));
  if (!activeStandType) {
    notFound();
  }
  const heroImage = getStandTypeHeroImage(category, activeStandType, products);
  const isReviewCategory = category.slug === "reviews";
  const reviewPlatforms = isReviewCategory
    ? featuredReviewPlatforms.filter(({ slug }) => products.some((product) => product.slug === slug))
    : [];
  const isMultiLinkCategory = category.slug === "website-links";
  const defaultStandType = lockedStandTypes.find((standType) => standType.slug === activeStandType.slug);
  const standTypeDescription = (activeStandType.shortDescription || activeStandType.description)?.trim();
  // Refresh original catalog copy while preserving merchant-authored headings and descriptions.
  const title = !activeStandType.title || activeStandType.title === defaultStandType?.title
    ? withoutSiteTitleSuffix(category.seoTitle)
    : activeStandType.title;
  const usesDefaultDescription = !standTypeDescription || standTypeDescription === defaultStandType?.description
    || (isMultiLinkCategory && standTypeDescription === legacyMultiLinkCopy.intro);
  const description = usesDefaultDescription
    ? category.description
    : standTypeDescription;
  const pageCopy = getBusinessUsePageCopy({ description, longContent: activeStandType.longContent });
  const copy = { ...pageCopy, intro: refreshLegacyText(pageCopy.intro) ?? pageCopy.intro, body: refreshLegacyText(pageCopy.body) };
  const buyerIntent = activeStandType.buyerIntent || category.buyerIntent;
  const optionsId = isReviewCategory ? "review-stand-options" : "stand-options";
  const hasMultiLinkOptions = products.some(productSupportsMultiLink);

  return (
    <main className="tr-public-shell text-ink">
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", href: "/" }, { name: "Shop all stands", href: "/shop" }, { name: title, href: getCategoryHref(category.slug) }])} />
      {products.length > 0 ? <JsonLd data={itemListJsonLd(title, getCategoryHref(category.slug), products.filter((product) => isListedProductSlug(product.slug)).map((product) => ({ name: productPageHeading(product.title), href: `/product/${product.slug}` })))} /> : null}
      <CategoryHero
        backLink={{ href: "/shop", label: "Shop all stands" }}
        eyebrow={category.eyebrow}
        title={title}
        cta={products.length > 0 ? { href: `#${optionsId}`, label: isReviewCategory ? "Browse all review stands" : "Browse all stand options" } : undefined}
        body={copy.intro}
        media={isMultiLinkCategory && (!activeStandType.bannerImageUrl || heroImage.src === multiLinkDemoImage.src) ? <MultiLinkDemoVisual /> : undefined}
        image={{ ...heroImage, priority: true }}
      />

      <SectionShell tone="soft" spacing="compact">
        <div className="tr-container">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="tr-eyebrow">{products.length} {products.length === 1 ? "stand" : "stands"}</p>
            <h2 id={optionsId} className="tr-section-title mt-2 scroll-mt-24">
              {isReviewCategory ? "Shop custom review stands by platform" : optionsHeading[category.slug] ?? "Shop all stand options"}
            </h2>
          </div>
          <p className="tr-body-sm max-w-xl">{buyerIntent}</p>
        </div>
        {copy.body ? <p className="tr-body-sm mt-4 max-w-3xl whitespace-pre-line">{copy.body}</p> : null}
        {reviewPlatforms.some(({ slug }) => slug === "google-review-stand") ? (
          <p className="tr-body-sm mt-4 max-w-3xl">
            Want customers to open your Google review form? Choose a <Link href="/product/google-review-stand" className="font-semibold text-brand underline underline-offset-4">custom Google review stand</Link> and <Link href="/google-review-link-generator" className="font-semibold text-brand underline underline-offset-4">find your location’s review link</Link> before ordering.
          </p>
        ) : null}
        {reviewPlatforms.length > 0 ? (
          <nav aria-label="Review stand platforms" className="mt-5 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
            {reviewPlatforms.map(({ label, slug }) => (
              <Link key={slug} href={`/product/${slug}`} prefetch={false} className="tr-button-outline">
                {label}
              </Link>
            ))}
          </nav>
        ) : null}
        {hasMultiLinkOptions ? (
          <p className="tr-body-sm mt-4 max-w-3xl">
            Optional hosted Multi-Link costs {formatPrice(hostedMultiLinkServiceAddon.monthlyPriceCents)}/month per page, in addition to the physical stand price. Includes up to {hostedMultiLinkServiceAddon.maxLinks} editable links.
          </p>
        ) : null}
        <div className="tr-product-grid mt-6">
          {products.length > 0 ? (
            products.map((product) => <ProductCard key={product.slug} product={product} linkType={categoryCardLinkType[category.slug]} />)
          ) : (
            <div className="col-span-full py-6 text-sm font-semibold text-muted">
              Products are being prepared.
            </div>
          )}
        </div>
        </div>
      </SectionShell>
      <CategoryBuyingGuide slug={category.slug} products={products} />
      {isReviewCategory ? (
        <SectionShell spacing="compact">
          <div className="tr-container">
            <h2 className="tr-section-title">Set up a Google review stand for your business</h2>
            <GoogleReviewStandGuideLinks />
          </div>
        </SectionShell>
      ) : null}
    </main>
  );
}
