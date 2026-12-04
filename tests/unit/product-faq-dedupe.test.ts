import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isListedProductSlug } from "@/lib/storefront-redirects";
// @ts-expect-error plain ES module script without type declarations
import { BACKUP_TABLE, buildSql, faqDedupe } from "../../scripts/content/2026-12-04-product-faq-dedupe.mjs";

const entries = Object.entries(faqDedupe as Record<string, { drop: string; keep: string }>);

describe("product FAQ duplicate removal SQL", () => {
  it("removes one FAQ from each of 14 listed products and keeps a different one", () => {
    expect(entries).toHaveLength(14);
    for (const [slug, pair] of entries) {
      expect(isListedProductSlug(slug), slug).toBe(true);
      expect(pair.drop, slug).not.toBe(pair.keep);
    }
  });

  it("backs up first, guards every update and matches the committed SQL file", () => {
    const sql = buildSql() as string;
    const statements = sql.split("\n").filter((line) => !line.startsWith("--") && line.trim());
    expect(statements[0]).toMatch(new RegExp(`^CREATE TABLE IF NOT EXISTS ${BACKUP_TABLE} AS SELECT`));
    // The Neon SQL editor splits statements on every semicolon, including ones inside quoted text.
    for (const statement of statements) expect(statement.indexOf(";"), statement.slice(0, 80)).toBe(statement.length - 1);
    const updates = statements.filter((line) => line.startsWith("UPDATE products"));
    expect(updates).toHaveLength(14);
    for (const update of updates) {
      expect(update).toContain("jsonb_array_length(product_faqs) >= 4");
      expect(update).toContain("ORDER BY t.n");
      expect(update.match(/product_faqs @> /g)).toHaveLength(2);
      expect(update).not.toMatch(/\b(description|price|sku|image|title|seo_)\w*\s*=/i);
    }
    expect(readFileSync("scripts/content/2026-12-04-product-faq-dedupe.sql", "utf8").replace(/\r\n/g, "\n")).toBe(sql);
  });
});
