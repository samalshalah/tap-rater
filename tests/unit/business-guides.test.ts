import { existsSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { businessGuides, businessGuideHref, guideModified, guideStand, guidesForStand, relatedBusinessGuides } from "@/data/business-guides";
import { businessGuideContent } from "@/content/business-guides";
import { migratedProducts } from "@/data/migrated-products";

const contentFiles = ["src/content/business-guides.tsx", "src/content/business-guides-google.tsx", "src/content/business-guides-platforms.tsx"];
const source = contentFiles.map((file) => readFileSync(file, "utf8")).join("\n");
const productSlugs = new Set(migratedProducts.map((product) => product.slug));
const publicFile = (path: string) => `public${path}`;

describe("business guides", () => {
  it.each(["google-review-link-qr-code", "how-to-ask-for-google-reviews", "get-more-google-reviews"])(
    "links directly to the free generator in the body of %s", (slug) => {
      const html = businessGuideContent[slug].sections.map(section => renderToStaticMarkup(section.content)).join("");
      expect(html).toContain('href="/google-review-link-generator"');
    }
  );

  it("has content, unique slugs and unique titles for every guide", () => {
    expect(businessGuides.length).toBe(14);
    for (const key of ["slug", "title", "seoTitle", "description"] as const) {
      expect(new Set(businessGuides.map((guide) => guide[key])).size).toBe(businessGuides.length);
    }
    for (const guide of businessGuides) {
      const content = businessGuideContent[guide.slug];
      expect(content, guide.slug).toBeDefined();
      expect(content.sections.length, guide.slug).toBeGreaterThanOrEqual(4);
      expect(content.faqs.length, guide.slug).toBeGreaterThanOrEqual(3);
      expect(content.sources.length, guide.slug).toBeGreaterThan(0);
      expect(new Set(content.sections.map((section) => section.id)).size).toBe(content.sections.length);
    }
    expect(Object.keys(businessGuideContent).sort()).toEqual(businessGuides.map((guide) => guide.slug).sort());
  });

  it("keeps search titles and descriptions within snippet length", () => {
    for (const guide of businessGuides) {
      // The site adds " | Tap Rater" (12 characters); keep the full title within 65.
      expect(guide.seoTitle.length, guide.slug).toBeLessThanOrEqual(53);
      expect(guide.description.length, guide.slug).toBeGreaterThanOrEqual(110);
      expect(guide.description.length, guide.slug).toBeLessThanOrEqual(160);
      expect(guide.published).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(guideModified(guide)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(guideModified(guide) >= guide.published, guide.slug).toBe(true);
    }
  });

  it("points every stand and image at a real product and file", () => {
    for (const guide of businessGuides) {
      expect(productSlugs.has(guide.productHref.replace("/product/", "")), guide.productHref).toBe(true);
      expect(existsSync(publicFile(guide.image)), guide.image).toBe(true);
      expect(guide.relatedStands.length, guide.slug).toBeGreaterThan(0);
      for (const slug of guide.relatedStands) {
        const stand = guideStand(slug);
        expect(productSlugs.has(slug), slug).toBe(true);
        expect(existsSync(publicFile(stand.image)), stand.image).toBe(true);
      }
    }
  });

  it("only links to guides and products that exist", () => {
    const guideLinks = [...source.matchAll(/href="\/guides\/([a-z0-9-]+)"/g)].map((match) => match[1]);
    const productLinks = [...source.matchAll(/href="\/product\/([a-z0-9-]+)"/g)].map((match) => match[1]);
    expect(guideLinks.length).toBeGreaterThan(20);
    for (const slug of guideLinks) expect(businessGuides.some((guide) => guide.slug === slug), slug).toBe(true);
    for (const slug of productLinks) expect(productSlugs.has(slug), slug).toBe(true);
  });

  it("links every guide from at least one other guide", () => {
    for (const guide of businessGuides) {
      expect(source.includes(`href="${businessGuideHref(guide)}"`) || businessGuides.some((other) => other !== guide && relatedBusinessGuides(other).includes(guide)), guide.slug).toBe(true);
    }
  });

  it("shows three hand-picked, existing guides in Keep learning", () => {
    for (const guide of businessGuides) {
      expect(new Set(relatedBusinessGuides(guide)).size, guide.slug).toBe(3);
      expect(relatedBusinessGuides(guide), guide.slug).not.toContain(guide);
    }
    const yelp = businessGuides.find((guide) => guide.slug === "yelp-reviews-without-asking")!;
    expect(relatedBusinessGuides(yelp)[0].slug).toBe("claim-yelp-business-page");
    expect(relatedBusinessGuides(yelp)).toHaveLength(3);
    expect(guidesForStand("yelp-review-stand").map((guide) => guide.slug)).toEqual(["yelp-reviews-without-asking", "claim-yelp-business-page"]);
  });

  it("tells Trustpilot users to invite everyone, not a sample", () => {
    expect(source).not.toMatch(/every third order|impartial selection/i);
  });

  it("never offers incentives or asks for Yelp reviews", () => {
    expect(source).not.toMatch(/in exchange for (a|your) (5|five)-star/i);
    const yelp = readFileSync("src/content/business-guides-platforms.tsx", "utf8").split('"claim-yelp-business-page"')[0];
    expect(yelp).not.toMatch(/leave (us )?a (Yelp )?review on Yelp/i);
    expect(yelp).not.toMatch(/review us on Yelp/i);
  });
});
