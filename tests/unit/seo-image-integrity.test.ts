import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PrismaticShopMenu } from "@/components/prismatic/shop-menu";
import { migratedProducts, type MigratedProduct } from "@/data/migrated-products";
import { defaultOffers } from "@/lib/offers";
import { buildMerchantFeed } from "@/lib/merchant-feed";
import { getPrimaryProductImage, getProductPhotoUrls } from "@/lib/product-gallery";
import { productJsonLd } from "@/lib/seo";
import { productPageHeading } from "@/lib/branded-product-title";
import { isListedProductSlug } from "@/lib/storefront-redirects";
import { isPublicLaunchStorefrontProduct } from "@/lib/product-repository";
import { getCanonicalRedirectUrl } from "@/lib/canonical-request";
// @ts-expect-error The production audit is a plain Node script.
import { compareProduct, foreignPlatform, parseFeed, platformOf } from "../../scripts/audit-seo.mjs";

const staticYelp = migratedProducts.find((p) => p.slug === "yelp-review-stand")!;
const yelpPhotos = ["01-white-background-angled", "02-customization-steps", "03-front-product"]
  .map((name) => ({ src: `/product-galleries/custom-v3/yelp-review-stand/${name}.webp`, alt: "" }));
yelpPhotos[0].alt = "Custom Yelp Review Stand with business logo, NFC and QR code";
// The shape the production database returns: catalog-managed, with its own photo list.
const databaseYelp: MigratedProduct = { ...staticYelp, catalogManaged: true, title: "Custom Yelp Review Stand with Your Logo & QR Code", images: yelpPhotos };
const listed = migratedProducts.filter((p) => isPublicLaunchStorefrontProduct(p) && isListedProductSlug(p.slug));
const platforms: string[] = [...new Set(listed.map((p) => platformOf(p.slug)).filter(Boolean))] as string[];

function feedItem(product: MigratedProduct) {
  return parseFeed(buildMerchantFeed([product], defaultOffers))[0];
}
function jsonLdImages(product: MigratedProduct): string[] {
  const data = productJsonLd(product) as Record<string, unknown>;
  return [data.image ?? (data.hasVariant as Record<string, unknown>[] | undefined)?.[0]?.image].flat().filter(Boolean) as string[];
}

describe("one primary product image for every channel", () => {
  it("gives a database-managed Yelp stand its own Yelp photo in the feed, JSON-LD and gallery order", () => {
    const primary = getPrimaryProductImage(databaseYelp)!;
    expect(primary.src).toBe(yelpPhotos[0].src);
    expect(primary.alt).toBe("Custom Yelp Review Stand with business logo, NFC and QR code");
    const item = feedItem(databaseYelp);
    expect(item.image).toBe(`https://taprater.com${yelpPhotos[0].src}`);
    expect(item.additionalImages).toEqual(yelpPhotos.slice(1).map((photo) => `https://taprater.com${photo.src}`));
    expect(jsonLdImages(databaseYelp)[0]).toBe(item.image);
    expect(item.title).toBe("Custom Yelp Review Stand with Your Logo & QR Code");
  });

  it("names the Yelp stand by its search keyword in the H1", () => {
    expect(productPageHeading(databaseYelp.title)).toBe("Custom Yelp Review Stand with NFC & QR");
  });

  it("never shows another platform's stand as a listed product's main photo", () => {
    for (const product of listed) {
      const urls = getProductPhotoUrls(product);
      expect(urls.length, product.slug).toBeGreaterThan(0);
      for (const url of urls) expect(foreignPlatform(url, product.slug, platforms), `${product.slug}: ${url}`).toBeUndefined();
      expect(feedItem(product).image, product.slug).toBe(`https://taprater.com${urls[0]}`);
      expect(jsonLdImages(product)[0], product.slug).toBe(`https://taprater.com${urls[0]}`);
    }
  });

  it("flags a product with no photo instead of borrowing another stand's image", () => {
    // A new stand with no photo and no configured thumbnail yet.
    const bare: MigratedProduct = { ...databaseYelp, slug: "new-platform-review-stand", images: [], assetSet: undefined };
    expect(getPrimaryProductImage(bare)).toBeUndefined();
    expect(jsonLdImages(bare)).toEqual([]);
    expect(() => buildMerchantFeed([bare], defaultOffers)).toThrow("Merchant catalog is empty");
  });

  it("keeps a Google photo out of a Yelp listing even when an admin pastes it in", () => {
    const google = "/product-galleries/google-custom/tap-rater-custom-google-review-stand-01-white-background-angled.webp";
    expect(foreignPlatform(google, "yelp-review-stand", platforms)).toBe("google");
    expect(foreignPlatform(google, "google-review-stand", platforms)).toBeUndefined();
    expect(foreignPlatform("/uploads-optimized/use-cases/restaurants-cafes.webp", "yelp-review-stand", platforms)).toBeUndefined();
    expect(foreignPlatform("/product-galleries/custom-v3/facebook-follow-stand/01.webp", "facebook-review-stand", platforms)).toBeUndefined();
  });
});

describe("site header", () => {
  it("keeps the shop menu's Google stand photo out of the server HTML, so it can't become another product's search thumbnail", () => {
    const html = renderToStaticMarkup(createElement(PrismaticShopMenu, { label: "Shop", pathname: "/product/yelp-review-stand" }));
    expect(html).toContain('href="/product/google-review-stand"');
    expect(html).not.toMatch(/<img[^>]*google/);
  });
});

describe("retired product URLs", () => {
  it("leaves retired and renamed slugs out of the Merchant feed", () => {
    const retired = migratedProducts.filter((p) => ["book-appointment-stand", "view-menu-stand", "book-your-next-visit-stand", "view-our-menu-stand"].includes(p.slug));
    expect(retired.length).toBeGreaterThan(0);
    const feed = buildMerchantFeed([...retired, databaseYelp], defaultOffers);
    expect(parseFeed(feed).map((item: { link: string }) => item.link)).toEqual(["https://taprater.com/product/yelp-review-stand?design=branded"]);
  });

  it.each([
    ["book-appointment-stand", "https://taprater.com/product/connect-with-us-stand"],
    ["view-menu-stand", "https://taprater.com/product/menu-and-order-stand"],
    ["visit-website-stand", "https://taprater.com/category/website-link-stands"]
  ])("sends /product/%s to its replacement in one hop", (slug, target) => {
    expect(getCanonicalRedirectUrl(new Request(`https://taprater.com/product/${slug}`))?.toString()).toBe(target);
  });
});

describe("production SEO audit checks", () => {
  const base = "https://taprater.com";
  const yelpImage = `${base}${yelpPhotos[0].src}`;
  const page = { canonical: `${base}/product/yelp-review-stand`, robots: "", title: "Yelp", description: "d", h1: ["Yelp"], invalidJsonLd: false,
    productNodes: 1, images: [yelpImage], ogImage: yelpImage, twitterImage: yelpImage, primaryImageOfPage: yelpImage, sku: "TR-YELP-STAND-BRD", price: "49.00", availability: "https://schema.org/InStock" };
  const item = { link: `${base}/product/yelp-review-stand?design=branded`, image: yelpImage, additionalImages: [], mpn: "TR-YELP-STAND-BRD", price: "49.00 USD", availability: "in_stock" };
  const check = (overrides: { page?: object; item?: object }) => compareProduct({ slug: "yelp-review-stand", base, platforms,
    page: { ...page, ...overrides.page }, feedItem: { ...item, ...overrides.item }, sitemapImages: [yelpImage] });

  it("passes a consistent product", () => expect(check({})).toEqual([]));
  it("fails when the feed shows a Google stand for Yelp", () => {
    const google = `${base}/product-galleries/google-custom/tap-rater-custom-google-review-stand-01-white-background-angled.webp`;
    expect(check({ item: { image: google } }).join("\n")).toMatch(/feed image_link .* shows the google stand/);
  });
  it("fails when another platform's stand appears in the page before its own photo", () => {
    const own = "/product-galleries/custom-v3/yelp-review-stand/01-white-background-angled-w1200.webp";
    expect(check({ page: { pageImages: ["/uploads-optimized/brand/tap-rater-logo-w160.webp", own, "/product-galleries/google-custom/x-google-review-stand-w640.webp"] } })).toEqual([]);
    expect(check({ page: { pageImages: ["/assets/custom-google.webp", own] } }).join("\n")).toMatch(/custom-google\.webp \(the google stand\) before its own photo/);
    expect(check({ page: { pageImages: ["/uploads-optimized/brand/tap-rater-logo-w160.webp"] } }).join("\n")).toMatch(/never shows its main photo/);
  });
  it("fails on price, SKU or canonical conflicts", () => {
    const problems = check({ item: { price: "59.00 USD", mpn: "OTHER" }, page: { canonical: `${base}/product/google-review-stand` } }).join("\n");
    expect(problems).toMatch(/feed price 59 differs/);
    expect(problems).toMatch(/feed mpn OTHER differs/);
    expect(problems).toMatch(/canonical is/);
  });
});
