import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { productPlatformCopy } from "@/data/product-platform-copy";
import { isListedProductSlug } from "@/lib/storefront-redirects";
// @ts-expect-error plain ES module script without type declarations
import { BACKUP_TABLE, SETUP_PARAGRAPH, SPEC_PARAGRAPH, TEMPLATE_FAQ, buildSql, productCopy } from "../../scripts/content/2026-12-04-product-copy.mjs";

type Copy = { close: string; faq?: { question: string; answer: string } };
const entries = Object.entries(productCopy as Record<string, Copy>);
const shingles = (text: string) => {
  const list = text.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
  return new Set(list.slice(0, Math.max(0, list.length - 4)).map((_, i) => list.slice(i, i + 5).join(" ")));
};
const platformName: Record<string, string> = {
  cars: "Cars.com", hotels: "Hotels.com", realtor: "Realtor.com", homes: "Homes.com", apartments: "Apartments.com",
  ubereats: "Uber Eats", martindale: "Martindale-Hubbell", x: "X profile"
};
const own = (copy: Copy) => `${copy.close} ${copy.faq ? `${copy.faq.question} ${copy.faq.answer}` : ""}`;

describe("product copy rewrite SQL", () => {
  it("covers the 51 listed stands except the Google stand", () => {
    expect(entries).toHaveLength(51);
    for (const [slug] of entries) expect(isListedProductSlug(slug), slug).toBe(true);
    expect(productCopy).not.toHaveProperty("google-review-stand");
  });

  it("names the platform and gives every product its own wording", () => {
    for (const [slug, copy] of entries) {
      const base = slug.replace(/-(?:review|follow)-stand$/, "");
      if (base !== slug) expect(own(copy).toLowerCase(), slug).toContain((platformName[base] ?? base).toLowerCase());
      for (const [other, otherCopy] of entries) {
        if (other === slug) continue;
        const mine = shingles(copy.close);
        const shared = [...mine].filter((phrase) => shingles(otherCopy.close).has(phrase)).length;
        expect(shared / mine.size, `${slug} vs ${other}`).toBeLessThan(0.25);
      }
      const platform = productPlatformCopy[slug];
      if (platform) {
        const mine = shingles(own(copy));
        const code = shingles(`${platform.audience} ${platform.placement}`);
        expect([...mine].filter((phrase) => code.has(phrase)).length / mine.size, slug).toBeLessThan(0.15);
      }
    }
  });

  it("replaces the shared FAQ everywhere except Yelp, and never asks for reviews with incentives", () => {
    const questions = entries.flatMap(([, copy]) => (copy.faq ? [copy.faq.question] : []));
    expect(new Set(questions).size).toBe(questions.length);
    expect(questions).not.toContain(TEMPLATE_FAQ);
    for (const [slug, copy] of entries) {
      expect(Boolean(copy.faq), slug).toBe(slug !== "yelp-review-stand");
      expect(own(copy).toLowerCase(), slug).not.toMatch(/\b(discount|free gift|reward|coupon|gift card) for (a )?reviews?\b/);
    }
    expect(own((productCopy as Record<string, Copy>)["yelp-review-stand"]).toLowerCase()).not.toMatch(/\b(leave|write|ask for) (us )?a review\b/);
  });

  it("backs up first, guards every update and matches the committed SQL file", () => {
    const sql = buildSql() as string;
    const statements = sql.split("\n").filter((line) => !line.startsWith("--") && line.trim());
    expect(statements[0]).toMatch(new RegExp(`^CREATE TABLE IF NOT EXISTS ${BACKUP_TABLE} AS SELECT`));
    const updates = statements.filter((line) => line.startsWith("UPDATE products"));
    expect(updates).toHaveLength(51);
    // The Neon SQL editor splits statements on every semicolon, including ones inside quoted text.
    for (const statement of statements) expect(statement.indexOf(";"), statement.slice(0, 80)).toBe(statement.length - 1);
    for (const update of updates) {
      expect(update).toContain(`position('${SPEC_PARAGRAPH}' in description) > 0`);
      expect(update).toContain(`position('${SETUP_PARAGRAPH}' in description) > 0`);
      expect(update).not.toMatch(/\b(price|sku|image|title|seo_)\w*\s*=/i);
    }
    expect(sql).toContain(`-- Undo: UPDATE products p SET description = b.description, product_faqs = b.product_faqs`);
    expect(readFileSync("scripts/content/2026-12-04-product-copy.sql", "utf8").replace(/\r\n/g, "\n")).toBe(sql);
  });
});
