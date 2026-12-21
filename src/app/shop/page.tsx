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
import { getShopResultWindow, searchAndSortShopProducts } from "@/lib/shop-catalog";
import { buildShopHref, normalizeShopQuery, type ShopQuery, type ShopSearchParams } from "@/lib/shop-query";
import { productMatchesCategory } from "@/lib/category-products";
import { breadcrumbJsonLd, itemListJsonLd, JsonLd } from "@/lib/seo";
import { productPageHeading } from "@/lib/branded-product-title";
import { isListedProductSlug } from "@/lib/storefront-redirects";

export const metadata: Metadata = {
  title: "Shop NFC and QR Tabletop Stands",
  description:
    "Shop Tap Rater tabletop NFC and QR stands for reviews, social media, booking, menus, feedback, websites, and custom links.",
  alternates: { canonical: "/shop" },
};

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
  const query: ShopQuery = { ...filters, type: selectedType?.slug, use: selectedUse?.slug };
  const filteredProducts = searchAndSortShopProducts(products.filter((product) => {
    const selectedCategorySlug = selectedType
      ? standTypeToCategorySlug(selectedType.slug)
      : undefined;
    const matchesType = selectedType
      ? selectedCategorySlug !== undefined &&
        productMatchesCategory(product, selectedCategorySlug)
      : true;
    const matchesUse = selectedUse
      ? selectedUse.productSlugs.includes(product.slug) ||
        (!product.catalogManaged && product.businessUseSlugs?.includes(selectedUse.slug))
      : true;
    return matchesType && matchesUse;
  }), query);
  const { visibleCount, nextPage } = getShopResultWindow(filteredProducts.length, query.page);
  const visibleProducts = filteredProducts.slice(0, visibleCount);
  const hasFilters = Boolean(selectedType || selectedUse || query.design || query.q);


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
          <h1 className="tr-page-title mt-4">{query.design === "branded" ? "Stands with your logo and QR." : "Shop NFC and QR stands."}</h1>
          <p className="mt-4 text-sm leading-6 text-muted sm:text-base">Shop custom NFC and QR tabletop stands for Google reviews, social media, menus, bookings, and customer feedback. Every stand includes your logo, NFC and a printed QR code. Choose your stand and approve your design before payment.</p>
        </div>
        <div className="tr-container">
          <div>
            <div className="min-w-0" id="shop-results">
              <ShopControls query={query} filters={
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
                Showing {visibleCount} of {filteredProducts.length} products{query.q ? ` for "${query.q}"` : ""}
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

              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 xl:gap-4">
                {visibleProducts.length > 0 ? (
                  visibleProducts.map((product) => (
                    <ProductCard
                      key={product.slug}
                      product={product}
                      design={query.design}
                    />
                  ))
                ) : (
                  <div className="col-span-full grid justify-items-start gap-3 border-y border-line py-10">
                    <SearchX size={24} className="text-muted" aria-hidden="true" />
                    <h2 className="text-lg font-semibold text-ink">No matching stands</h2>
                    <Link href="/shop" prefetch={false} scroll={false} className="tr-button-outline">View all stands</Link>
                  </div>
                )}
              </div>
              {nextPage ? (
                <div className="mt-6 flex flex-col items-center gap-2">
                  <Link href={buildShopHref({ ...query, page: nextPage })} prefetch={false} scroll={false} className="tr-button-outline gap-2" aria-label="Load more products">
                    <Plus size={16} aria-hidden="true" /> Load more
                  </Link>
                  <p className="text-xs text-muted">{filteredProducts.length - visibleCount} more products</p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </SectionShell>
    </main>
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
  const categorySlug = standTypeToCategorySlug(slug);
  if (!categorySlug) {
    return 0;
  }

  return products.filter((product) => productMatchesCategory(product, categorySlug)).length;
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

function getPublicStandTypeLabel(standType: StandTypeForFilter) {
  return shortStandTypeLabels[standType.slug] ?? standType.title;
}

function businessUseProductCount(businessUse: BusinessUseForFilter, products: ProductForFilter[]) {
  return products.filter((product) =>
    businessUse.productSlugs.includes(product.slug) ||
    (!product.catalogManaged && product.businessUseSlugs?.includes(businessUse.slug)),
  ).length;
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
  // Options with no stands are left out, unless they are the one selected.
  const types = standTypes.filter((standType) => selectedType?.slug === standType.slug || getStandTypeProductCount(standType.slug, products) > 0);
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
