import { describe, expect, it } from "vitest";
import { imageOwner, isValidImageUrl, productIntegrityProblems } from "@/lib/product-integrity";
import { productContentSchema } from "@/lib/validators";

const gallery = (slug: string) => [1, 2, 3].map((n) => ({ src: `/product-galleries/custom-v3/${slug}/0${n}-view.webp`, alt: `${slug} photo ${n}` }));

const catalog = [
  { slug: "google-review-stand", sku: "TR-GOOGLE-REV-ST", primaryPlatformSlug: "google", images: [{ src: "/product-galleries/google-custom/tap-rater-custom-google-review-stand-01-white-background-angled.webp", alt: "Google stand" }], assetSet: { brandedAngledImageUrl: "/uploads/products/taprater-stands/google/google-custom-angled.png" } },
  { slug: "facebook-review-stand", sku: "TR-FACEBOOK-STAND", primaryPlatformSlug: "facebook", images: gallery("facebook-review-stand"), assetSet: { brandedAngledImageUrl: "/uploads/products/taprater-stands/facebook/facebook-custom-angled.png" } },
  { slug: "hotels-review-stand", sku: "TR-HOTELS-STAND", primaryPlatformSlug: "hotels", images: gallery("hotels-review-stand"), assetSet: { brandedAngledImageUrl: "/uploads/products/taprater-stands/hotels-com/hotels-com-custom-angled.png" } },
  { slug: "yelp-review-stand", sku: "TR-YELP-STAND", primaryPlatformSlug: "yelp", images: gallery("yelp-review-stand"), assetSet: { brandedAngledImageUrl: "/uploads/products/taprater-stands/yelp/yelp-custom-angled.png" } }
] as unknown as Parameters<typeof productIntegrityProblems>[1];

function yelp(overrides: Record<string, unknown> = {}) {
  return productContentSchema.parse({
    slug: "yelp-review-stand",
    title: "Custom Yelp Review Stand with Your Logo & QR Code",
    seoTitle: "Custom Yelp Review Stand – NFC & QR Code",
    sku: "TR-YELP-STAND",
    categorySlug: "reviews",
    primaryPlatformSlug: "yelp",
    status: "active",
    isActive: true,
    basePriceCents: 4900,
    stockStatus: "instock",
    images: gallery("yelp-review-stand"),
    assetSet: { brandedAngledImageUrl: "/uploads/products/taprater-stands/yelp/yelp-custom-angled.png" },
    ...overrides
  });
}

describe("product save integrity checks", () => {
  it("accepts a correct product, including a shared lifestyle photo", () => {
    const images = [...gallery("yelp-review-stand"), { src: "/uploads-optimized/use-cases/restaurants-cafes-w1200.webp", alt: "Stand on a restaurant counter" }];
    expect(productIntegrityProblems(yelp({ images }), catalog)).toEqual([]);
  });

  it("blocks another product's photo, by product folder or platform stand folder", () => {
    const google = { src: "/product-galleries/google-custom/tap-rater-custom-google-review-stand-01-white-background-angled-w640.webp", alt: "Yelp stand" };
    expect(productIntegrityProblems(yelp({ images: [google, ...gallery("yelp-review-stand")] }), catalog).join("\n"))
      .toMatch(/Main image .*google-review-stand.* belongs to "google-review-stand"/);
    expect(productIntegrityProblems(yelp({ assetSet: { brandedAngledImageUrl: "/uploads/products/taprater-stands/hotels-com/hotels-com-custom-angled.png" } }), catalog).join("\n"))
      .toMatch(/Branded angled image .* belongs to "hotels-review-stand"/);
  });

  it("matches whole slugs only and accepts the product's own platform folder", () => {
    expect(imageOwner("/uploads/products/taprater-stands/hotels-com/x.png", { slug: "hotels-review-stand", primaryPlatformSlug: "hotels" }, catalog)).toBeUndefined();
    expect(imageOwner("/product-galleries/custom-v3/tiktok-follow-stand/01.webp", { slug: "x-follow-stand", primaryPlatformSlug: "x" }, [{ slug: "tiktok-follow-stand" }] as never)).toBe("tiktok-follow-stand");
    expect(imageOwner("/product-galleries/custom-v3/tiktok-follow-stand/01.webp", { slug: "tiktok-follow-stand" }, [{ slug: "x-follow-stand" }] as never)).toBeUndefined();
  });

  it("blocks a main photo already used as another product's main photo", () => {
    const shared = { src: "/uploads/shared-stand.webp", alt: "Stand" };
    const others = [...catalog, { slug: "angi-review-stand", sku: "TR-ANGI-STAND", images: [shared], assetSet: {} }] as typeof catalog;
    expect(productIntegrityProblems(yelp({ images: [shared] }), others).join("\n")).toMatch(/already the main image of "angi-review-stand"/);
  });

  it("blocks duplicate SKUs, wrong platforms and invalid image URLs", () => {
    const problems = productIntegrityProblems(yelp({ sku: "tr-facebook-stand", primaryPlatformSlug: "google", images: [{ src: "javascript:alert(1)", alt: "x" }, { src: "//cdn.example.com/a.webp", alt: "x" }, { src: "http://example.com/a.webp", alt: "x" }] }), catalog).join("\n");
    expect(problems).toMatch(/SKU "tr-facebook-stand" already belongs to "facebook-review-stand"/);
    expect(problems).toMatch(/Platform "google" does not match/);
    expect(problems.match(/is not a valid image URL/g)).toHaveLength(3);
    expect(isValidImageUrl("https://images.example.com/stand.webp")).toBe(true);
  });

  it("requires alt text, an SEO title and the platform keyword on public products", () => {
    const problems = productIntegrityProblems(yelp({ title: "Custom Review Stand", seoTitle: "", images: [{ src: "/product-galleries/custom-v3/yelp-review-stand/01.webp", alt: "" }] }), catalog).join("\n");
    expect(problems).toMatch(/Main image needs alt text/);
    expect(problems).toMatch(/needs an SEO title/);
    expect(problems).toMatch(/Title "Custom Review Stand" should name the platform \(yelp\)/);
  });

  it("lets drafts and hidden products save without the public-page requirements", () => {
    expect(productIntegrityProblems(yelp({ status: "draft", title: "Work in progress", seoTitle: "", images: [] }), catalog)).toEqual([]);
  });
});

