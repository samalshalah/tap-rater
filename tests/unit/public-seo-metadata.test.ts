import { businessGuides, businessGuideHref, guideModified } from "@/data/business-guides";
import { existsSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { catalogCategories, migratedProducts } from "@/data/migrated-products";
import { categoryToStandTypeSlug, getCategoryHref } from "@/lib/category-routes";
import { getPrimaryProductImage, getProductPhotoUrls } from "@/lib/product-gallery";
import { defaultSocialImage, indexableRobots } from "@/lib/social-metadata";
import sitemap from "@/app/sitemap";
import { metadata as rootMetadata } from "@/app/layout";
import { metadata as homeMetadata } from "@/app/page";
import CategoryPage, { generateMetadata as categoryMetadata } from "@/app/category/[slug]/page";
import { generateMetadata as solutionMetadata } from "@/app/business/[slug]/page";
import ProductPage, { generateMetadata as productMetadata } from "@/app/product/[slug]/page";

const mocks = vi.hoisted(() => ({
  products: vi.fn(), product: vi.fn(), businessUses: vi.fn(), businessUse: vi.fn(), standType: vi.fn(), standTypes: vi.fn()
}));
vi.mock("@/components/layout/site-shell", () => ({ SiteShell: () => null }));
vi.mock("@/lib/product-repository", () => ({
  getStorefrontProducts: mocks.products,
  getStorefrontProductsForCrawlers: mocks.products,
  getStorefrontProductBySlug: mocks.product,
  getStorefrontProductsByCategory: mocks.products,
  getRelatedStorefrontProductsForProduct: mocks.products
}));
vi.mock("@/lib/admin-business-uses", () => ({
  getPublicBusinessUses: mocks.businessUses, getPublicBusinessUseBySlug: mocks.businessUse
}));
vi.mock("@/lib/admin-stand-types", () => ({ getPublicStandTypeBySlug: mocks.standType, getPublicStandTypes: mocks.standTypes }));
vi.mock("next/navigation", () => ({
  permanentRedirect: (path: string) => { throw new Error(`REDIRECT:${path}`); },
  notFound: () => { throw new Error("NOT_FOUND"); },
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/"
}));

const params = (slug: string) => ({ params: Promise.resolve({ slug }) });
const googleStand = migratedProducts.find((product) => product.slug === "google-review-stand")!;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.products.mockResolvedValue([googleStand]);
  mocks.product.mockResolvedValue(googleStand);
  mocks.businessUses.mockResolvedValue([{ slug: "restaurants" }]);
  mocks.businessUse.mockResolvedValue({ slug: "restaurants", title: "Restaurants", description: "Restaurant stands" });
  mocks.standType.mockResolvedValue(undefined);
  mocks.standTypes.mockResolvedValue(catalogCategories.map((category) => ({ slug: categoryToStandTypeSlug(category.slug) })));
});

describe("canonical public category URLs", () => {
  it.each(["standard", "branded"])("routes the %s variant to custom when redirecting an old product slug", async (design) => {
    await expect(ProductPage({ ...params("follow-us-stand"), searchParams: Promise.resolve({ design }) }))
      .rejects.toThrow(`REDIRECT:/product/follow-us-social-media-stand?design=branded`);
    expect(mocks.product).not.toHaveBeenCalled();
  });

  it.each(catalogCategories)("keeps $slug lookup consistent with the public URL", (category) => {
    const path = getCategoryHref(category.slug);
    expect(path).toBe(category.slug === "custom-stands" ? "/shop?design=branded" : category.slug === "website-links" ? "/category/website-link-stands" : `/category/${category.slug}`);
  });

  it("publishes the canonical Multi-Link category once and keeps products and business uses", async () => {
    mocks.products.mockResolvedValue([googleStand, migratedProducts.find((product) => product.slug === "connect-with-us-stand")!]);
    const entries = await sitemap();
    const paths = entries.map((entry) => new URL(entry.url).pathname);
    expect(paths.filter((path) => path === "/category/website-link-stands")).toHaveLength(1);
    expect(paths).not.toContain("/category/website-links");
    expect(paths).toContain("/product/google-review-stand");
    expect(paths).toContain("/business/restaurants");
    expect(paths).toContain("/multi-link");
    const articlePaths = businessGuides.map(businessGuideHref);
    expect(articlePaths).toContain("/guides/google-review-link-qr-code");
    expect(articlePaths).toContain("/guides/yelp-reviews-without-asking");
    expect(paths).toContain("/guides");
    for (const guide of businessGuides) {
      const path = businessGuideHref(guide);
      expect(paths.filter((candidate) => candidate === path)).toHaveLength(1);
      expect(entries.find((entry) => new URL(entry.url).pathname === path)?.lastModified).toBe(guideModified(guide));
    }
    // Undated catalog pages must not acquire a fabricated build-time modified date.
    expect(entries.filter((entry) => !articlePaths.includes(new URL(entry.url).pathname))
      .every((entry) => entry.lastModified === undefined)).toBe(true);
    expect(entries.find((entry) => entry.url.endsWith("/product/google-review-stand"))?.images).toEqual(getProductPhotoUrls(googleStand).map((src) => new URL(src, "https://taprater.com").toString()));
  });

  it("excludes empty and disabled categories and the retired custom stands page", async () => {
    mocks.standTypes.mockResolvedValue([{ slug: "social-media-stands" }]);
    const paths = (await sitemap()).map((entry) => new URL(entry.url).pathname);
    expect(paths.filter((path) => path.startsWith("/category/"))).toEqual([]);
    expect(paths).not.toContain("/custom-stands");
    expect(paths).not.toContain("/category/custom-stands");
    expect(paths).not.toContain("/setup-new-taprater");
    expect(paths).not.toContain("/change-taprater-link");
    expect(paths).not.toContain("/review-links-generator");
  });

  it("omits retired product URLs even when the public catalog still returns them", async () => {
    mocks.products.mockResolvedValue([
      ...["book-appointment-stand", "view-menu-stand", "book-your-next-visit-stand",
        "view-our-menu-stand", "google-review-white-plate", "multi-link-stand"]
        .map((slug) => ({ ...googleStand, slug })),
      googleStand,
      migratedProducts.find((product) => product.slug === "connect-with-us-stand")!,
      migratedProducts.find((product) => product.slug === "menu-and-order-stand")!
    ]);
    const paths = (await sitemap()).map(({ url }) => new URL(url).pathname);
    expect(paths.filter((path) => path.startsWith("/product/"))).toEqual([
      "/product/google-review-stand", "/product/connect-with-us-stand", "/product/menu-and-order-stand"
    ]);
    expect(paths).toContain("/multi-link");
  });

  it("includes the populated secondary appointment and feedback collections", async () => {
    mocks.products.mockResolvedValue([
      migratedProducts.find((product) => product.slug === "connect-with-us-stand")!,
      { ...migratedProducts.find((product) => product.slug === "rate-your-experience-stand")!, categorySlug: "reviews" }
    ]);
    const paths = (await sitemap()).map((entry) => new URL(entry.url).pathname);
    expect(paths).toContain("/category/appointments");
    expect(paths).toContain("/category/feedback");
  });

  it("refreshes seeded review category snippets while respecting merchant edits", async () => {
    const reviews = catalogCategories.find(category => category.slug === "reviews")!;
    mocks.standType.mockResolvedValue(reviews);
    const metadata = await categoryMetadata(params("reviews"));
    // Too long with "| Tap Rater", so the site name is left off.
    expect(metadata.title).toEqual({ absolute: "Custom NFC Review Stands for Google, Yelp & Facebook" });
    expect(metadata.description).toContain("preview your custom acrylic stand");
    expect(metadata.openGraph).toMatchObject({ title: "Custom NFC Review Stands for Google, Yelp & Facebook", description: metadata.description });
    mocks.standType.mockResolvedValue({ seoTitle: "Our stands | Tap Rater", seoDescription: "Merchant copy" });
    expect(await categoryMetadata(params("reviews"))).toMatchObject({ title: "Our stands", description: "Merchant copy" });
  });

  it("does not index an empty collection, but allows a populated enabled collection", async () => {
    mocks.standType.mockResolvedValue({ title: "Reviews" });
    mocks.products.mockResolvedValue([]);
    expect((await categoryMetadata(params("reviews"))).robots).toEqual({ index: false, follow: true });
    mocks.products.mockResolvedValue([googleStand]);
    expect((await categoryMetadata(params("reviews"))).robots).toEqual(indexableRobots);
    mocks.standType.mockResolvedValue(undefined);
    expect((await categoryMetadata(params("reviews"))).robots).toEqual({ index: false, follow: true });
  });

  it("redirects the retired custom collection to the branded catalog", async () => {
    await expect(CategoryPage(params("custom-stands"))).rejects.toThrow("REDIRECT:/shop?design=branded");
    expect(mocks.products).not.toHaveBeenCalled();
  });

  it.each(["website-links", "website-link-stands", "link-stands"])("uses the same canonical metadata for %s", async (slug) => {
    const metadata = await categoryMetadata(params(slug));
    expect(metadata.alternates?.canonical).toBe("/category/website-link-stands");
    expect(metadata.openGraph).toMatchObject({ url: "/category/website-link-stands" });
  });

  it("permanently redirects the old sitemap category before loading products", async () => {
    await expect(CategoryPage(params("website-links"))).rejects.toThrow("REDIRECT:/category/website-link-stands");
    expect(mocks.products).not.toHaveBeenCalled();
  });
});

describe("social preview image coverage", () => {
  it("provides a real shared fallback for root and overriding homepage metadata", () => {
    expect(rootMetadata.openGraph).toMatchObject({ images: [defaultSocialImage] });
    expect(homeMetadata.openGraph).toMatchObject({ images: [defaultSocialImage] });
    expect(existsSync(`public${defaultSocialImage.url}`)).toBe(true);
    // Let Next derive the image from each page's Open Graph data, not a root Twitter image.
    expect(rootMetadata.twitter).toEqual({ card: "summary_large_image" });
  });

  it("lets Google show large image previews site-wide", () => {
    expect(rootMetadata.robots).toEqual({ "max-image-preview": "large" });
  });

  it.each(catalogCategories)("provides an existing fallback image for $slug", async (category) => {
    const metadata = await categoryMetadata(params(category.slug));
    const images = metadata.openGraph?.images as Array<{ url: string; alt: string }>;
    expect(images).toHaveLength(1);
    expect(images[0].alt).toBeTruthy();
    expect(existsSync(`public${images[0].url}`)).toBe(true);
  });

  it.each([
    { bannerImageUrl: "https://cdn.example.com/banner.jpg", imageUrl: "/uploads/detail.jpg", expected: "https://cdn.example.com/banner.jpg" },
    { imageUrl: "/api/media/category-image", expected: "/api/media/category-image" }
  ])("honors category admin media $expected", async ({ expected, ...media }) => {
    mocks.standType.mockResolvedValue({ title: "Configured category", ...media });
    expect((await categoryMetadata(params("reviews"))).openGraph).toMatchObject({
      images: [{ url: expected, alt: "Configured category" }]
    });
  });

  it("uses the site fallback when business-use media is absent", async () => {
    expect((await solutionMetadata(params("restaurants"))).openGraph).toMatchObject({ images: [defaultSocialImage] });
  });

  it.each([
    { bannerImageUrl: "/uploads/banner.jpg", imageUrl: "/uploads/detail.jpg", expected: "/uploads/banner.jpg" },
    { imageUrl: "https://cdn.example.com/restaurant.jpg", expected: "https://cdn.example.com/restaurant.jpg" }
  ])("uses configured business-use media $expected", async ({ expected, ...media }) => {
    mocks.businessUse.mockResolvedValue({ slug: "restaurants", title: "Restaurants", ...media });
    expect((await solutionMetadata(params("restaurants"))).openGraph).toMatchObject({ images: [{ url: expected, alt: "Restaurants stands" }] });
  });

  // The page hero's first photo is the image every channel shares.
  const heroPhoto = () => getPrimaryProductImage(googleStand)!.src;

  it("preserves product-specific images instead of replacing them with the shared image", async () => {
    const metadata = await productMetadata(params("google-review-stand"));
    const images = metadata.openGraph?.images as Array<{ url: string }>;
    expect(images).toHaveLength(1);
    expect(new URL(images[0].url).pathname).toBe(heroPhoto());
  });

  it("shares the branded stand when the link selects the branded design", async () => {
    const metadata = await productMetadata({ ...params("google-review-stand"), searchParams: Promise.resolve({ design: "branded" }) });
    expect(metadata.openGraph).toMatchObject({
      url: "/product/google-review-stand",
      images: [{ url: expect.stringContaining(heroPhoto()) }]
    });
    expect(metadata.twitter).toMatchObject({ images: metadata.openGraph?.images });
  });

  it("provides a fallback for a product without gallery media", async () => {
    mocks.product.mockResolvedValue({ ...googleStand, images: [] });
    expect((await productMetadata(params("google-review-stand"))).openGraph).toMatchObject({ images: [{ url: expect.stringContaining(heroPhoto()) }] });
  });

  it("preserves not-found metadata for absent records", async () => {
    mocks.businessUse.mockResolvedValue(undefined);
    mocks.product.mockResolvedValue(undefined);
    expect(await solutionMetadata(params("missing"))).toEqual({ title: "Business Use Not Found" });
    expect(await productMetadata(params("missing"))).toEqual({ title: "Product Not Found" });
    expect(await categoryMetadata(params("missing"))).toEqual({ title: "Category Not Found" });
  });
});
