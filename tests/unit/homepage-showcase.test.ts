import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { migratedProducts } from "@/data/migrated-products";
import { HomepageLayout } from "@/components/storefront/homepage-layout";
import { HomepageBrowseCard } from "@/components/storefront/homepage-browse-card";
import { ProductCard } from "@/components/product/product-card";
import { getProductVisual } from "@/lib/storefront-visuals";
import { defaultHomepageContent } from "@/lib/website-content";
import { defaultHomepageShowcase, homepageShowcaseSchema, selectFeaturedHomepageProducts } from "@/lib/homepage-showcase";
import { homepageFaqs, moreFaqGroups } from "@/data/homepage-faqs";
import { getProductPurchaseOptions } from "@/lib/purchase-options";

const google = migratedProducts.find((product) => product.slug === "google-review-stand")!;
const render = (content = structuredClone(defaultHomepageContent), products = migratedProducts) =>
  renderToStaticMarkup(createElement(HomepageLayout, { content, products }));

describe("homepage shopping flow", () => {
  it("renders popular stands after the hero and before the product overview", () => {
    const html = render();
    expect([...html.matchAll(/data-home-section="([^"]+)"/g)].map((match) => match[1]))
      .toEqual(["hero", "popular-stands", "product-lines", "business", "actions", "questions"]);
    expect(html).not.toContain("data-home-featured-products");
    expect(html).not.toContain("Best Sellers");
  });

  it("renders ten collapsed FAQs and links to the other eighteen", () => {
    const html = render();
    const faqSection = html.split('data-home-section="questions">')[1]?.split("</section>")[0];
    expect(faqSection).toBeDefined();
    expect(faqSection?.match(/<details\b/g)).toHaveLength(10);
    expect(faqSection).toContain('href="/faqs"');
    const more = moreFaqGroups.flatMap((group) => group.faqs.map((faq) => faq.question));
    expect(more).toHaveLength(18);
    expect(more.some((question) => homepageFaqs.some((faq) => faq.question === question))).toBe(false);
    expect(faqSection).not.toMatch(/<details[^>]*\bopen(?:[\s=>])/);
  });

  it("keeps five real product action images and routes CTAs to related pages", () => {
    expect(defaultHomepageContent.actions.items).toHaveLength(5);
    expect(defaultHomepageContent.actions.items.every((item) => item.image.src.includes("/uploads/products/"))).toBe(true);
    const html = render();
    expect(html).toContain('href="/product/google-review-stand">Shop Google Review Stands');
    expect(html).toContain('href="/shop">Shop All Stands');
    expect(html).not.toContain('href="#');
    expect(html).not.toContain("NFC-only. No printed QR.");
    expect(html).toContain("Approve the preview before payment");
  });

  it("preserves category and product cards and business destinations", () => {
    const html = render();
    for (const item of defaultHomepageContent.actions.items) {
      expect(html).toContain(renderToStaticMarkup(createElement(HomepageBrowseCard, {
        href: item.href, title: item.title, description: item.description, image: item.image, variant: "type"
      })));
    }
    for (const scene of defaultHomepageShowcase.scenes) {
      expect(html).toContain(`href="/business/${scene.slug}"`);
      expect(html).toContain(scene.title.replaceAll("&", "&amp;"));
    }
    for (const slug of ["home-services", "legal", "real-estate", "retail-local-business"]) {
      expect(html.split(`href="/business/${slug}"`)).toHaveLength(2);
    }
    expect(html).toContain('href="/category/appointments"');
    expect(html).toContain('href="/category/feedback"');

  });

  it("only features configured, active, purchasable inventory and removes duplicates", () => {
    const products = [google, { ...google, slug: "inactive", isActive: false }, { ...google, slug: "disabled", purchaseOptions: [] }];
    expect(selectFeaturedHomepageProducts(products, ["missing", "inactive", "disabled", google.slug, google.slug]).map((product) => product.slug)).toEqual([google.slug]);
  });

  it("features the owner's five selected stands in the requested order", () => {
    const slugs = ["google-review-stand", "yelp-review-stand", "facebook-review-stand", "rate-your-experience-stand", "follow-us-social-media-stand"];
    expect(defaultHomepageShowcase.featuredProductSlugs).toEqual(slugs);
    expect(selectFeaturedHomepageProducts(migratedProducts, defaultHomepageShowcase.featuredProductSlugs).map((product) => product.slug)).toEqual(slugs);
  });

  it("fills the default category, product and business rows with five cards", () => {
    expect(defaultHomepageContent.actions.items).toHaveLength(5);
    expect(defaultHomepageShowcase.scenes).toHaveLength(5);
    expect(selectFeaturedHomepageProducts(migratedProducts, defaultHomepageShowcase.featuredProductSlugs)).toHaveLength(5);
    const products = Array.from({ length: 6 }, (_, index) => ({ ...google, slug: `stand-${index}` }));
    expect(selectFeaturedHomepageProducts(products, products.map((product) => product.slug))).toHaveLength(5);
    expect(homepageShowcaseSchema.safeParse({ ...defaultHomepageShowcase, featuredProductSlugs: products.map((product) => product.slug) }).success).toBe(false);
    expect(homepageShowcaseSchema.safeParse({ ...defaultHomepageShowcase, scenes: [...defaultHomepageShowcase.scenes, defaultHomepageShowcase.scenes[0]] }).success).toBe(false);
  });

  it("uses current purchase-option prices in hero and comparison", () => {
    const product = { ...google, purchaseOptions: getProductPurchaseOptions(google).map((option, index) => ({
      ...option, optionCode: option.id, title: option.label, description: option.summary,
      priceCents: option.id === "standard_direct" ? 4300 : 5700,
      requiresFrontProof: option.requiresFinalProof, isActive: true, sortOrder: index
    })) };
    const html = render(structuredClone(defaultHomepageContent), [product]);
    expect(html).not.toContain("$43");
    expect(html).toContain("$57 one-time, no monthly fee");
    expect(html).not.toContain("$39");
  });

  it("does not pretend an illustrative still is a real video or customer proof", () => {
    const html = render();
    expect(html).not.toContain("AI-edited product illustration");
    expect(html).not.toContain("<video");
    expect(html).not.toContain("See an actual tap.");
    expect(html).not.toContain("testimonial");
    expect(html).toContain("What is a Google Review Stand?");
  });

  it("keeps detailed demonstrations off the simplified homepage", () => {
    const content = structuredClone(defaultHomepageContent);
    content.showcase.tapVideoUrl = "/uploads/tap.mp4";
    expect(render(content)).not.toContain("<video");
    expect(render(content)).toContain('href="/bulk-orders"');
  });

  it("keeps optional media empty until supplied and validates URL protocols", () => {
    expect(homepageShowcaseSchema.safeParse(defaultHomepageShowcase).success).toBe(true);
    expect(defaultHomepageShowcase.tapVideoUrl).toBe("");
    for (const tapVideoUrl of ["javascript:alert(1)", "//example.com/test.mp4", "http://example.com/test.mp4"]) {
      expect(homepageShowcaseSchema.safeParse({ ...defaultHomepageShowcase, tapVideoUrl }).success).toBe(false);
    }
  });
});
