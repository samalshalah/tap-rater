import styles from "@/components/storefront/type-pages.module.css";
import heroStyles from "@/components/storefront/business-pages.module.css";
import type { Metadata } from "next";
import { PrismaticWave } from "@/components/prismatic/motion";
import Link from "next/link";
import { Plus, SearchX, X } from "lucide-react";
import { ProductCard } from "@/components/product/product-card";
import { ShopFilterLink } from "@/components/product/shop-filter-link";
import { ShopControls } from "@/components/product/shop-controls";
import { ShopFilterMenu } from "@/components/product/shop-filter-menu";
import { SectionShell } from "@/components/storefront/section";
import { getPublicBusinessUses } from "@/lib/admin-business-uses";
import { getPublicStandTypes } from "@/lib/admin-stand-types";
import { getStorefrontProducts } from "@/lib/product-repository";
import { getShopResultWindow, hasDifferentPrices, productMatchesBusiness, searchAndSortShopProducts } from "@/lib/shop-catalog";
import { buildShopHref, normalizeShopQuery, type ShopQuery, type ShopSearchParams } from "@/lib/shop-query";
import { productMatchesCategory } from "@/lib/category-products";
import { productSupportsMultiLink } from "@/lib/service-addons";
import { defaultSocialImage } from "@/lib/social-metadata";
import { breadcrumbJsonLd, itemListJsonLd, JsonLd } from "@/lib/seo";
import { productPageHeading } from "@/lib/branded-product-title";
import { isListedProductSlug } from "@/lib/storefront-redirects";

const title = "Shop NFC and QR Tabletop Stands";
const description =
  "Shop custom NFC and QR code stands with your logo for reviews, social media, menus and bookings. $39 each. U.S. shipping is $6.99, free on 3 or more stands.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/shop" },
  openGraph: { title: `${title} | Tap Rater`, description, url: "/shop", siteName: "Tap Rater", type: "website", images: [defaultSocialImage] },
  twitter: { card: "summary_large_image", title: `${title} | Tap Rater`, description },
};

const helpLinkClass = "inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4";
const typeLinks = [
  ["Reviews", "/category/reviews"],
  ["Social media", "/category/social-media"],
  ["Menus", "/category/menu"],
  ["Booking", "/category/appointments"],
  ["Feedback", "/category/feedback"],
  ["Multi-Link", "/multi-link"],
];
const anyPageStandSlug = "check-our-information-stand";

type ShopPageProps = {
  searchParams?: Promise<ShopSearchParams>;
};

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const filters = normalizeShopQuery(await searchParams);
  const [products, businessUses, standTypes] = await Promise.all([
    getStorefrontProducts(),
    getPublicBusinessUses(),
    getPublicStandTypes(),
  ]);
  const selectedType = resolveSelectedStandType(standTypes, filters?.type);
  const selectedUse = businessUses.find(
    (businessUse) => businessUse.slug === filters?.use,
  );
  const showPriceSorts = hasDifferentPrices(products, filters.design);
  const query: ShopQuery = {
    ...filters, type: selectedType?.slug, use: selectedUse?.slug,
    // Old links may still ask for a price sort that is hidden while every stand costs the same.
    sort: !showPriceSorts && filters.sort?.startsWith("price-") ? "featured" : filters.sort,
  };
  const filteredProducts = searchAndSortShopProducts(products.filter((product) => {
    const matchesType = selectedType ? productMatchesStandType(product, selectedType.slug) : true;
    const matchesUse = selectedUse ? productMatchesBusiness(product, selectedUse) : true;
    return matchesType && matchesUse;
  }), query, businessUses);
  const { visibleCount, nextPage } = getShopResultWindow(filteredProducts.length, query.page);
  const visibleProducts = filteredProducts.slice(0, visibleCount);
  const hasFilters = Boolean(selectedType || selectedUse || query.design || query.q);
  const cardLinkType = selectedType?.slug === multiLinkTypeSlug ? "page of links" : undefined;
  const offersAnyPageStand = products.some((product) => product.slug === anyPageStandSlug);

  return (
    <main className="tr-public-shell text-ink">
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", href: "/" }, { name: "Shop all stands", href: "/shop" }])} />
      {hasFilters ? null : <JsonLd data={itemListJsonLd("Shop NFC and QR Tabletop Stands", "/shop", filteredProducts.filter((product) => isListedProductSlug(product.slug)).map((product) => ({ name: productPageHeading(product.title), href: `/product/${product.slug}` })))} />}
      <SectionShell tone="soft" spacing="compact" id="stand-types" className={`scroll-mt-24 ${heroStyles.hero}`}>
        <div
          className={`tr-container tr-prismatic-shop-intro mb-6 sm:mb-8 ${heroStyles.banner} ${heroStyles.shopBanner}`}
        >
          <PrismaticWave variant="banner" priority />
          <p className="tr-eyebrow">Tap Rater shop</p>
          <h1 className="tr-page-title mt-4">{shopHeading(selectedType, selectedUse) ?? (query.design === "branded" ? "Stands with your logo and QR." : "Shop NFC and QR stands.")}</h1>
          <p className="mt-4 text-sm leading-6 text-muted sm:text-base">Shop custom NFC and QR tabletop stands for Google reviews, social media, menus, bookings and customer feedback. Every stand includes your logo, NFC and a printed QR code. Each stand is $39, and U.S. shipping is $6.99, free on 3 or more stands. You approve your design before you pay.</p>
        </div>
        <div className="tr-container">
          <div>
            <div className="min-w-0" id="shop-results">
              <ShopControls query={query} showPriceSorts={showPriceSorts} filters={
                <ShopFilterMenu key={`${selectedType?.slug ?? ""}:${selectedUse?.slug ?? ""}:${query.design ?? ""}`} activeCount={[selectedType, selectedUse, query.design].filter(Boolean).length}>
                  <FilterPanelContent
                    businessUses={businessUses}
                    products={products}
                    selectedType={selectedType}
                    selectedUse={selectedUse}
                    standTypes={standTypes}
                    query={query}
                  />
                </ShopFilterMenu>
              } />
              <p role="status" className="my-4 break-words text-sm text-muted">
                {filteredProducts.length ? `Showing ${visibleCount} of ${filteredProducts.length} ${filteredProducts.length === 1 ? "stand" : "stands"}` : "No stands found"}{query.q ? ` for "${query.q}"` : ""}
              </p>
              {hasFilters ? (
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    {query.design ? (
                      <Link href={buildShopHref({ ...query, design: undefined, page: undefined })} prefetch={false} scroll={false}
                        aria-label="Remove Logo + QR filter" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand">
                        Logo + QR <X size={14} aria-hidden="true" />
                      </Link>
                    ) : null}
                    {selectedType ? (
                      <Link
                        href={buildShopHref({ ...query, type: undefined, page: undefined })}
                        prefetch={false}
                        scroll={false}
                        aria-label={`Remove type filter: ${selectedType.title}`}
                        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand"
                      >
                        {selectedType.title} <X size={14} aria-hidden="true" />
                      </Link>
                    ) : null}
                    {selectedUse ? (
                      <Link
                        href={buildShopHref({ ...query, use: undefined, page: undefined })}
                        prefetch={false}
                        scroll={false}
                        aria-label={`Remove use filter: ${selectedUse.title}`}
                        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand"
                      >
                        {selectedUse.title} <X size={14} aria-hidden="true" />
                      </Link>
                    ) : null}
                    {query.q ? (
                      <Link href={buildShopHref({ ...query, q: undefined, page: undefined })} prefetch={false} scroll={false} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand">
                        Clear search <X size={14} aria-hidden="true" />
                      </Link>
                    ) : null}
                  </div>
                  <Link href="/shop" prefetch={false} scroll={false} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">
                    Reset all
                  </Link>
                </div>
              ) : null}

              {visibleProducts.length > 0 ? <h2 className="sr-only">Stands</h2> : null}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 xl:gap-4">
                {visibleProducts.length > 0 ? (
                  visibleProducts.map((product) => (
                    <ProductCard
                      key={product.slug}
                      product={product}
                      design={query.design}
                      linkType={cardLinkType}
                      nameAs="h3"
                    />
                  ))
                ) : (
                  <div className="col-span-full grid justify-items-start gap-3 border-y border-line py-10">
                    <SearchX size={24} className="text-muted" aria-hidden="true" />
                    <h2 className="max-w-full break-words text-lg font-semibold text-ink">{query.q ? `No stands match "${query.q}"` : "No stands match these filters"}</h2>
                    <p className="max-w-2xl text-sm leading-6 text-muted">
                      {query.q ? `Try a shorter word, like Google, menu or salon.${offersAnyPageStand ? " If you have a web page for it, the Business Information Stand can open that page." : ""}` : "Remove a filter or view all stands."}
                    </p>
                    <div className="flex flex-wrap gap-3">
                      <Link href="/shop" prefetch={false} scroll={false} className="tr-button-outline">View all stands</Link>
                      {query.q && offersAnyPageStand ? <Link href={`/product/${anyPageStandSlug}`} prefetch={false} className="tr-button-outline">See the Business Information Stand</Link> : null}
                    </div>
                  </div>
                )}
              </div>
              {nextPage ? (
                <div className="mt-6 flex flex-col items-center gap-2">
                  <Link href={buildShopHref({ ...query, page: nextPage })} prefetch={false} scroll={false} className="tr-button-outline gap-2" aria-label="Load more stands">
                    <Plus size={16} aria-hidden="true" /> Load more
                  </Link>
                  <p className="text-xs text-muted">{filteredProducts.length - visibleCount} more {filteredProducts.length - visibleCount === 1 ? "stand" : "stands"}</p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </SectionShell>
      <SectionShell spacing="compact">
        <div className="tr-container text-sm leading-6 text-muted">
          <h2 className="tr-section-title">Need help choosing?</h2>
          <p className="mt-3">
            See <Link href="/how-it-works" prefetch={false} className="font-semibold text-brand underline underline-offset-4">how it works</Link>, read <Link href="/faqs" prefetch={false} className="font-semibold text-brand underline underline-offset-4">common questions</Link>, or ask about <Link href="/bulk-orders" prefetch={false} className="font-semibold text-brand underline underline-offset-4">bulk orders</Link>.
          </p>
          <HelpLinks title="By type" links={typeLinks} />
          <HelpLinks title="By business" links={businessUses.filter((businessUse) => businessUseProductCount(businessUse, products) > 0).map((businessUse) => [shortBusinessUseLabels[businessUse.slug] ?? businessUse.title, `/business/${businessUse.slug}`])} />
        </div>
      </SectionShell>
    </main>
  );
}

function HelpLinks({ title, links }: { title: string; links: string[][] }) {
  return (
    <nav aria-label={title} className="mt-4 flex flex-wrap items-center gap-x-5">
      <span className="font-semibold text-ink">{title}:</span>
      {links.map(([label, href]) => <Link key={href} href={href} prefetch={false} className={helpLinkClass}>{label}</Link>)}
    </nav>
  );
}

type StandTypeForFilter = Awaited<
  ReturnType<typeof getPublicStandTypes>
>[number];

function resolveSelectedStandType(
  standTypes: StandTypeForFilter[],
  value: string | undefined,
) {
  if (!value) return undefined;
  return standTypes.find(
    (standType) =>
      standType.slug === value ||
      standTypeToCategorySlug(standType.slug) === value,
  );
}

const multiLinkTypeSlug = "website-link-stands";

/** The Multi-Link filter shows every stand that can add Multi-Link, the same list as /multi-link. */
function productMatchesStandType(product: ProductForFilter, slug: string) {
  if (slug === multiLinkTypeSlug) return productSupportsMultiLink(product);
  const categorySlug = standTypeToCategorySlug(slug);
  return categorySlug !== undefined && productMatchesCategory(product, categorySlug);
}

function standTypeToCategorySlug(slug: string) {
  const map: Record<string, string> = {
    "review-stands": "reviews",
    "social-media-stands": "social-media",
    "appointment-reservation-stands": "appointments",
    "menu-info-stands": "menu",
    "feedback-survey-stands": "feedback",
    "website-link-stands": "website-links",
    "custom-stands": "custom-stands",
  };

  return map[slug];
}

type BusinessUseForFilter = Awaited<
  ReturnType<typeof getPublicBusinessUses>
>[number];
type ProductForFilter = Awaited<
  ReturnType<typeof getStorefrontProducts>
>[number];

function getStandTypeProductCount(slug: string, products: ProductForFilter[]) {
  return products.filter((product) => productMatchesStandType(product, slug)).length;
}

/** Short names for the filter pills; anything new falls back to its admin title. */
const shortStandTypeLabels: Record<string, string> = {
  "review-stands": "Reviews",
  "social-media-stands": "Social media",
  "appointment-reservation-stands": "Booking",
  "feedback-survey-stands": "Feedback",
  "menu-info-stands": "Menu & ordering",
  "website-link-stands": "Multi-Link",
  "custom-stands": "Custom",
};
const shortBusinessUseLabels: Record<string, string> = {
  "restaurant-food": "Restaurants",
  "hotel-travel": "Hotels & travel",
  "healthcare-dental": "Healthcare & dental",
  "beauty-salon-wellness": "Salons & spas",
  "retail-local-business": "Retail",
  "home-services": "Home services",
  "real-estate": "Real estate",
};

/** Page heading words for each filter; anything new falls back to its admin title. */
const standTypeHeadings: Record<string, string> = {
  "review-stands": "Review stands",
  "social-media-stands": "Social media stands",
  "appointment-reservation-stands": "Booking stands",
  "feedback-survey-stands": "Feedback stands",
  "menu-info-stands": "Menu and ordering stands",
  "website-link-stands": "Multi-Link stands",
  "custom-stands": "Custom stands",
};
const businessUseHeadings: Record<string, string> = {
  automotive: "dealerships and repair shops",
  "restaurant-food": "restaurants",
  "hotel-travel": "hotels and travel",
  "healthcare-dental": "medical and dental offices",
  "beauty-salon-wellness": "salons and spas",
  "retail-local-business": "retail stores",
  "home-services": "home services",
  "real-estate": "real estate",
  legal: "law firms",
};

function shopHeading(standType?: StandTypeForFilter, businessUse?: BusinessUseForFilter) {
  if (!standType && !businessUse) return undefined;
  const stands = standType ? standTypeHeadings[standType.slug] ?? standType.title : "Stands";
  return businessUse ? `${stands} for ${businessUseHeadings[businessUse.slug] ?? businessUse.title}` : stands;
}

function getPublicStandTypeLabel(standType: StandTypeForFilter) {
  return shortStandTypeLabels[standType.slug] ?? standType.title;
}

function businessUseProductCount(businessUse: BusinessUseForFilter, products: ProductForFilter[]) {
  return products.filter((product) => productMatchesBusiness(product, businessUse)).length;
}

function FilterPanelContent({
  businessUses,
  products,
  selectedType,
  selectedUse,
  standTypes,
  query,
}: {
  businessUses: BusinessUseForFilter[];
  products: ProductForFilter[];
  selectedType?: StandTypeForFilter;
  selectedUse?: BusinessUseForFilter;
  standTypes: StandTypeForFilter[];
  query: ShopQuery;
}) {
  // Options with no stands, or with every stand, are left out unless they are the one selected.
  const types = standTypes.filter((standType) => {
    const count = getStandTypeProductCount(standType.slug, products);
    return selectedType?.slug === standType.slug || (count > 0 && count < products.length);
  });
  const uses = businessUses.filter((businessUse) => selectedUse?.slug === businessUse.slug || businessUseProductCount(businessUse, products) > 0);
  return (
    <div className={styles.pillPanel}>
      <FilterGroup title="What it does">
        {types.map((standType) => (
          <FilterLink
            key={standType.slug}
            active={selectedType?.slug === standType.slug}
            href={buildShopHref({
              design: query.design,
              q: query.q,
              sort: query.sort,
              type: selectedType?.slug === standType.slug ? undefined : standType.slug,
              use: selectedUse?.slug,
            })}
            label={getPublicStandTypeLabel(standType)}
          />
        ))}
      </FilterGroup>

      <FilterGroup title="Your business">
        {uses.map((businessUse) => (
          <FilterLink
            key={businessUse.slug}
            active={selectedUse?.slug === businessUse.slug}
            href={buildShopHref({
              design: query.design,
              q: query.q,
              sort: query.sort,
              type: selectedType?.slug,
              use: selectedUse?.slug === businessUse.slug ? undefined : businessUse.slug,
            })}
            label={shortBusinessUseLabels[businessUse.slug] ?? businessUse.title}
          />
        ))}
      </FilterGroup>

      {selectedType || selectedUse || query.design ? (
        <div className={styles.pillFooter}>
          <Link href={buildShopHref({ q: query.q, sort: query.sort })} prefetch={false} scroll={false} className={styles.pillClear}>
            Clear all
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function FilterGroup({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <div role="group" aria-label={title}>
      <p className={styles.pillLabel}>{title}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function FilterLink({ active, href, label }: { active: boolean; href: string; label: string }) {
  return <ShopFilterLink active={active} href={href} label={label} className={styles.pill} />;
}
