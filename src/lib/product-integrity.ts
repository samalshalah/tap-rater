import type { MigratedProduct } from "@/data/migrated-products";
import customProductGalleries from "@/data/custom-product-galleries.json";
import type { ProductContentInput } from "@/lib/product-catalog-validators";
import { isListedProductSlug } from "@/lib/storefront-redirects";

/**
 * Checks run before an admin save or CSV import writes a product. They stop the mistakes that put
 * one product's photo on another product's page, feed item and search result, while allowing
 * shared lifestyle photos and merchant uploads: an image only counts as another product's when its
 * path names that product's slug, or that product's platform folder of stand photos.
 */

type OtherProduct = Pick<MigratedProduct, "slug" | "sku" | "primaryPlatformSlug" | "images" | "assetSet">;

const PLATFORM_SUFFIX = /-(?:review|follow|connect|message)-(?:stand|plate)$/;
const compact = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
const unsized = (src: string) => src.trim().split(/[?#]/)[0].replace(/-w\d+(\.\w+)$/, "$1").toLowerCase();

/** Platform words in a slug, e.g. "yelp" for yelp-review-stand; none for text stands. */
export function slugPlatform(slug: string) {
  return PLATFORM_SUFFIX.test(slug) ? slug.replace(PLATFORM_SUFFIX, "") : undefined;
}

function ownPlatform(product: { slug: string; primaryPlatformSlug?: string | null }) {
  const fromSlug = slugPlatform(product.slug);
  return compact(fromSlug ?? product.primaryPlatformSlug ?? "");
}

/** Root-relative site paths and https URLs only. */
export function isValidImageUrl(src: string) {
  const value = src.trim();
  if (/^\/(?!\/)\S+$/.test(value)) return true;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function namesSlug(path: string, slug: string) {
  return new RegExp(`(^|[^a-z0-9])${slug.replace(/[-]/g, "\\-")}([^a-z0-9]|$)`).test(path);
}

/** The product whose slug or platform stand folder an image path names, when it is not this product. */
export function imageOwner(src: string, product: { slug: string; primaryPlatformSlug?: string | null }, others: OtherProduct[]) {
  const path = unsized(src);
  if (namesSlug(path, product.slug)) return undefined;
  const bySlug = others.find((other) => other.slug !== product.slug && namesSlug(path, other.slug));
  if (bySlug) return bySlug.slug;
  const folder = path.match(/\/taprater-stands\/([a-z0-9-]+)\//)?.[1];
  if (!folder) return undefined;
  const folderPlatform = compact(folder.replace(/-(?:com|follow|connect)$/, ""));
  const own = ownPlatform(product);
  if (!folderPlatform || folderPlatform === own) return undefined;
  return others.find((other) => other.slug !== product.slug && ownPlatform(other) === folderPlatform)?.slug;
}

function mainImage(product: { images?: Array<{ src: string }>; assetSet?: { brandedAngledImageUrl?: string | null } }) {
  return product.images?.[0]?.src?.trim() || product.assetSet?.brandedAngledImageUrl?.trim() || undefined;
}

/** Problems that block a save. Empty when the product is safe to write. */
export function productIntegrityProblems(input: ProductContentInput, existing: OtherProduct[]): string[] {
  const problems: string[] = [];
  const others = existing.filter((product) => product.slug !== input.slug);
  const isPublic = input.status === "active" && input.isActive && isListedProductSlug(input.slug);

  const skuOwner = others.find((product) => product.sku.trim().toLowerCase() === input.sku.trim().toLowerCase());
  if (skuOwner) problems.push(`SKU "${input.sku}" already belongs to "${skuOwner.slug}", so both would share a Merchant Center ID.`);

  const platform = slugPlatform(input.slug);
  if (platform && input.primaryPlatformSlug && compact(platform) !== compact(input.primaryPlatformSlug)) {
    problems.push(`Platform "${input.primaryPlatformSlug}" does not match this product's slug "${input.slug}" (expected ${platform}).`);
  }

  const images = [
    ...input.images.map((image, index) => ({ src: image.src, alt: image.alt, label: index === 0 ? "Main image" : `Image ${index + 1}` })),
    ...(input.assetSet.brandedAngledImageUrl ? [{ src: input.assetSet.brandedAngledImageUrl, alt: undefined, label: "Branded angled image" }] : []),
    ...(input.assetSet.multiLinkAngledImageUrl ? [{ src: input.assetSet.multiLinkAngledImageUrl, alt: undefined, label: "Multi-Link angled image" }] : [])
  ];
  for (const image of images) {
    if (!isValidImageUrl(image.src)) {
      problems.push(`${image.label} "${image.src}" is not a valid image URL. Use a site path starting with / or an https:// URL.`);
      continue;
    }
    const owner = imageOwner(image.src, input, others);
    if (owner) problems.push(`${image.label} ${unsized(image.src)} belongs to "${owner}". Use this product's own photo.`);
    if (isPublic && image.alt !== undefined && !image.alt.trim()) problems.push(`${image.label} needs alt text describing this product.`);
  }

  const main = mainImage(input);
  const sharedMain = main && others.find((product) => {
    const theirs = mainImage(product);
    return theirs && unsized(theirs) === unsized(main);
  });
  if (sharedMain) problems.push(`Main image ${unsized(main)} is already the main image of "${sharedMain.slug}". Each product needs its own main photo.`);

  if (isPublic) {
    const hasCodeGallery = Boolean((customProductGalleries as Record<string, unknown[]>)[input.slug]?.length);
    if (!main && !hasCodeGallery) problems.push("A public product needs a main image.");
    if (!input.seoTitle?.trim()) problems.push("A public product needs an SEO title.");
    const keyword = platform ? compact(platform) : "";
    if (keyword) {
      if (!compact(input.title).includes(keyword)) problems.push(`Title "${input.title}" should name the platform (${platform}).`);
      if (input.seoTitle?.trim() && !compact(input.seoTitle).includes(keyword)) problems.push(`SEO title "${input.seoTitle}" should name the platform (${platform}).`);
    }
  }

  return problems;
}
