import type { MetadataRoute } from "next";
import { catalogCategories } from "@/data/migrated-products";
import { getPublicBusinessUses } from "@/lib/admin-business-uses";
import { getPublicSiteUrl } from "@/lib/public-site-url";
import { getStorefrontProductsForCrawlers } from "@/lib/product-repository";
import { categoryToStandTypeSlug, getCategoryHref } from "@/lib/category-routes";
import { getPublicStandTypes } from "@/lib/admin-stand-types";
import { getProductPhotoUrls } from "@/lib/product-gallery";
import { productMatchesCategory } from "@/lib/category-products";
import { getStandTypeHeroImage } from "@/lib/stand-type-image";
import { isListedProductSlug } from "@/lib/storefront-redirects";
import { googleReviewStandGuides } from "@/lib/google-review-stand-guides";
import { businessGuides, businessGuideHref, guideModified } from "@/data/business-guides";

const siteUrl = getPublicSiteUrl();
const staticRoutes = [
  "",
  "/shop",
  "/business",
  "/how-it-works",
  "/guides",
  ...businessGuides.map(businessGuideHref),
  "/nfc-vs-qr-google-review-stand",
  ...googleReviewStandGuides.map(({ href }) => href),
  "/multi-link",
  "/multi-link/demo",
  "/multi-link/many-locations",
  "/google-reviews",
  "/google-review-link-generator",
  "/pricing",
  "/stand-bundles",
  "/bulk-orders",
  "/support",
  "/faqs",
  "/contact-us",
  "/shipping",
  "/terms",
  "/privacy-policy",
  "/refund-policy"
];

function route(path: string): MetadataRoute.Sitemap[number] {
  return {
    url: `${siteUrl}${path}`
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, businessUses, standTypes] = await Promise.all([getStorefrontProductsForCrawlers(), getPublicBusinessUses(), getPublicStandTypes()]);
  const canonicalProducts = products.filter(({ slug }) => isListedProductSlug(slug));
  const productRoutes = canonicalProducts.map((product) => `/product/${product.slug}`);
  const categoryRoutes = catalogCategories
    .filter((category) => category.slug !== "custom-stands"
      && standTypes.some((type) => type.slug === categoryToStandTypeSlug(category.slug))
      && canonicalProducts.some((product) => productMatchesCategory(product, category.slug)))
    .map((category) => getCategoryHref(category.slug));
  const businessUseRoutes = businessUses.map((businessUse) => `/business/${businessUse.slug}`);
  const paths = Array.from(new Set([...staticRoutes, ...categoryRoutes, ...businessUseRoutes, ...productRoutes]));

  const imageUrl = (src: string) => new URL(src, siteUrl).toString();
  const pageImages = new Map<string, string[]>(canonicalProducts.map((product) => [`/product/${product.slug}`, getProductPhotoUrls(product).map(imageUrl)]));
  for (const businessUse of businessUses) {
    const image = businessUse.bannerImageUrl || businessUse.imageUrl;
    if (image) pageImages.set(`/business/${businessUse.slug}`, [imageUrl(image)]);
  }
  for (const category of catalogCategories) {
    const path = getCategoryHref(category.slug);
    if (!categoryRoutes.includes(path)) continue;
    const standType = standTypes.find((type) => type.slug === categoryToStandTypeSlug(category.slug));
    const image = getStandTypeHeroImage(category, standType, canonicalProducts.filter((product) => productMatchesCategory(product, category.slug)));
    if (image?.src) pageImages.set(path, [imageUrl(image.src)]);
  }
  const guideDates = new Map(businessGuides.map((guide) => [businessGuideHref(guide), guideModified(guide)] as const));
  return paths.map((path) => ({
    ...route(path),
    ...(guideDates.has(path) ? { lastModified: guideDates.get(path) } : {}),
    ...(pageImages.get(path)?.length ? { images: pageImages.get(path) } : {})
  }));
}
