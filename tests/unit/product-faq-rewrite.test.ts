import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isListedProductSlug } from "@/lib/storefront-redirects";
// @ts-expect-error plain ES module script without type declarations
import { BACKUP_TABLE, buildSql, faqRewrite, oldQuestion } from "../../scripts/content/2026-12-04-product-faq-rewrite.mjs";
// @ts-expect-error plain ES module script without type declarations
import { productCopy } from "../../scripts/content/2026-12-04-product-copy.mjs";

type Faq = { name: string; question: string; answer: string };
const entries = Object.entries(faqRewrite as Record<string, Faq>);
const shingles = (text: string) => {
  const list = text.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
  return new Set(list.slice(0, Math.max(0, list.length - 4)).map((_, i) => list.slice(i, i + 5).join(" ")));
};
const shared = (a: string, b: string) => {
  const mine = shingles(a);
  const theirs = shingles(b);
  return mine.size ? [...mine].filter((phrase) => theirs.has(phrase)).length / mine.size : 0;
};

describe("product FAQ rewrite SQL", () => {
  it("covers 34 listed review stands and names the platform in each question", () => {
    expect(entries).toHaveLength(34);
    for (const [slug, faq] of entries) {
      expect(isListedProductSlug(slug), slug).toBe(true);
      expect(slug, slug).toMatch(/-review-stand$/);
      expect(faq.question.toLowerCase(), slug).toContain(faq.name.toLowerCase());
      expect(faq.question, slug).not.toMatch(/^What does the /);
      expect(faq.answer.split(/\s+/).length, slug).toBeLessThanOrEqual(45);
    }
  });

  it("gives every product its own question and answer", () => {
    const questions = entries.map(([, faq]) => faq.question.toLowerCase());
    expect(new Set(questions).size).toBe(questions.length);
    const earlier = Object.values(productCopy as Record<string, { faq?: { question: string } }>).flatMap((copy) => (copy.faq ? [copy.faq.question.toLowerCase()] : []));
    for (const question of questions) expect(earlier).not.toContain(question);
    for (const [slug, faq] of entries) {
      for (const [other, otherFaq] of entries) {
        if (other !== slug) expect(shared(faq.answer, otherFaq.answer), `${slug} vs ${other}`).toBeLessThan(0.35);
      }
      expect(`${faq.question} ${faq.answer}`.toLowerCase(), slug).not.toMatch(/\b(discount|free gift|reward|coupon|gift card) for (a )?reviews?\b/);
    }
  });

  it("backs up first, guards every update and matches the committed SQL file", () => {
    const sql = buildSql() as string;
    const statements = sql.split("\n").filter((line) => !line.startsWith("--") && line.trim());
    expect(statements[0]).toMatch(new RegExp(`^CREATE TABLE IF NOT EXISTS ${BACKUP_TABLE} AS SELECT`));
    // The Neon SQL editor splits statements on every semicolon, including ones inside quoted text.
    for (const statement of statements) expect(statement.indexOf(";"), statement.slice(0, 80)).toBe(statement.length - 1);
    const updates = statements.filter((line) => line.startsWith("UPDATE products"));
    expect(updates).toHaveLength(34);
    for (const [slug, faq] of entries) {
      const update = updates.find((line) => line.includes(`WHERE slug = '${slug}'`));
      expect(update, slug).toContain(`product_faqs @> '[{"question":"${oldQuestion(faq.name)}"}]'::jsonb`);
      expect(update, slug).toContain("ORDER BY t.n");
      expect(update, slug).not.toMatch(/\b(description|price|sku|image|title|seo_)\w*\s*=/i);
    }
    expect(readFileSync("scripts/content/2026-12-04-product-faq-rewrite.sql", "utf8").replace(/\r\n/g, "\n")).toBe(sql);
  });
});
