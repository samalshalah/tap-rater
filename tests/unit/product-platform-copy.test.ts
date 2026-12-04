import { describe, expect, it } from "vitest";
import catalog from "@/data/client-catalog.json";
import { productPlatformCopy } from "@/data/product-platform-copy";
import { isListedProductSlug } from "@/lib/storefront-redirects";

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const shingles = (text: string) => {
  const list = text.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
  return new Set(list.slice(0, Math.max(0, list.length - 4)).map((_, i) => list.slice(i, i + 5).join(" ")));
};
const platformName: Record<string, string> = {
  "cars-review-stand": "Cars.com", "hotels-review-stand": "Hotels.com", "realtor-review-stand": "Realtor.com", "homes-review-stand": "Homes.com",
  "apartments-review-stand": "Apartments.com", "ubereats-review-stand": "Uber Eats", "bbb-review-stand": "Better Business Bureau", "x-follow-stand": "X"
};
const entries = Object.entries(productPlatformCopy);

describe("platform copy on product pages", () => {
  it("covers only real, listed products", () => {
    const slugs = new Set((catalog as { products: Array<{ slug: string }> }).products.map((product) => product.slug));
    for (const [slug] of entries) {
      expect(slugs.has(slug), slug).toBe(true);
      expect(isListedProductSlug(slug), slug).toBe(true);
    }
    expect(entries.length).toBeGreaterThanOrEqual(50);
  });

  it("names the platform and stays short enough to read", () => {
    for (const [slug, copy] of entries) {
      const platform = /-(?:review|follow)-stand$/.test(slug) ? platformName[slug] ?? slug.replace(/-(?:review|follow)-stand$/, "") : undefined;
      if (platform) expect(copy.audience.toLowerCase(), slug).toContain(platform.toLowerCase());
      for (const text of [copy.audience, copy.placement]) {
        expect(words(text), `${slug}: ${text}`).toBeGreaterThanOrEqual(18);
        expect(words(text), `${slug}: ${text}`).toBeLessThanOrEqual(60);
      }
    }
  });

  it("gives every product its own wording", () => {
    for (const [slug, copy] of entries) {
      const own = shingles(`${copy.audience} ${copy.placement}`);
      for (const [other, otherCopy] of entries) {
        if (other === slug) continue;
        const theirs = shingles(`${otherCopy.audience} ${otherCopy.placement}`);
        const shared = [...own].filter((phrase) => theirs.has(phrase)).length;
        expect(shared / own.size, `${slug} vs ${other}`).toBeLessThan(0.2);
      }
    }
  });

  it("never suggests incentives or asks Yelp customers for reviews", () => {
    for (const [slug, copy] of entries) {
      const text = `${copy.audience} ${copy.placement}`.toLowerCase();
      expect(text, slug).not.toMatch(/\b(discount|free gift|reward|coupon) for (a )?reviews?\b/);
    }
    expect(productPlatformCopy["yelp-review-stand"].audience).toMatch(/asks businesses not to request reviews/);
  });
});
