// Product FAQ tidy-up, 4 December 2026 (owner-requested).
// On 14 products, two FAQs asked the same thing. This removes the weaker one of each pair. The FAQ that
// covers it stays, and the rest of the list keeps its order. Every product keeps at least three FAQs.
// Run: node scripts/content/2026-12-04-product-faq-dedupe.mjs  → writes the .sql file beside it.
import { writeFileSync } from "node:fs";

export const BACKUP_TABLE = "products_backup_20261204_faq_dedupe";

/** drop: the question removed. keep: the question on the same product that already answers it. */
export const faqDedupe = {
  "fresha-review-stand": { drop: "Can it also help clients find our booking options?", keep: "Can a Fresha stand also help customers find booking information?" },
  "check-our-information-stand": { drop: "Can I update the information without replacing the stand?", keep: "Can I update the information after the stand is printed?" },
  "zillow-review-stand": { drop: "Should my Zillow stand link to an agent profile or a property listing?", keep: "Should the stand link to my agent profile or today's listing?" },
  "facebook-review-stand": { drop: "Is this the same as the Facebook Follow Stand?", keep: "How is this different from the Facebook Follow Stand?" },
  "carfax-review-stand": { drop: "Is a vehicle history report included?", keep: "Does this CARFAX stand include vehicle-history reports?" },
  "youtube-follow-stand": { drop: "Can I link to a specific playlist?", keep: "Should I use a YouTube channel or a playlist link?" },
  "bbb-review-stand": { drop: "Does the BBB stand include accreditation?", keep: "Does a BBB review stand mean my business is accredited?" },
  "airbnb-review-stand": { drop: "Does tapping the stand let anyone review our Airbnb?", keep: "Does an Airbnb review stand let any guest post a review?" },
  "ubereats-review-stand": { drop: "Will this let every visitor submit an Uber Eats rating?", keep: "Can a pickup visitor leave an Uber Eats review just by tapping?" },
  "martindale-review-stand": { drop: "Does a Martindale stand collect professional peer ratings?", keep: "Can clients leave a peer review rating?" },
  "zocdoc-review-stand": { drop: "Can anyone leave a Zocdoc review after tapping the stand?", keep: "Does tapping create an appointment or a verified review?" },
  "agoda-review-stand": { drop: "Can an Agoda review stand bypass a guest review invitation?", keep: "Which guests can review us on Agoda?" },
  "styleseat-review-stand": { drop: "Can I take this stand with me to a new salon suite?", keep: "Does a StyleSeat stand move with me if I change salons?" },
  "nextdoor-review-stand": { drop: "Will everyone be able to open my Nextdoor business link?", keep: "Can visitors use it without a Nextdoor account?" }
};

const q = (value) => `'${value.replace(/'/g, "''")}'`;
const has = (question) => `product_faqs @> ${q(JSON.stringify([{ question }]))}::jsonb`;

export function buildSql() {
  const slugs = Object.keys(faqDedupe);
  const lines = [
    "-- Owner-requested product FAQ tidy-up for taprater.com, 2026-12-04: remove one FAQ from each of 14 duplicate pairs.",
    "-- Target: tap-rater / tap-rater-production-20261104 (br-damp-fire-atg7dt22).",
    "-- Content only: one FAQ removed per product in product_faqs, other FAQs keep their order. Nothing else changes.",
    "-- Each update only applies if the product still has both FAQs of the pair and at least four FAQs.",
    `-- Undo: UPDATE products p SET product_faqs = b.product_faqs, updated_at = now() FROM ${BACKUP_TABLE} b WHERE p.slug = b.slug`,
    `CREATE TABLE IF NOT EXISTS ${BACKUP_TABLE} AS SELECT slug, product_faqs, updated_at FROM products WHERE slug IN (${slugs.map(q).join(", ")});`
  ];
  for (const [slug, pair] of Object.entries(faqDedupe)) {
    lines.push(`UPDATE products SET product_faqs = (SELECT jsonb_agg(t.f ORDER BY t.n) FROM jsonb_array_elements(product_faqs) WITH ORDINALITY AS t(f, n) WHERE t.f->>'question' <> ${q(pair.drop)}), updated_at = now() WHERE slug = ${q(slug)} AND jsonb_typeof(product_faqs) = 'array' AND jsonb_array_length(product_faqs) >= 4 AND ${has(pair.drop)} AND ${has(pair.keep)};`);
  }
  lines.push(`SELECT count(*) FILTER (WHERE jsonb_array_length(p.product_faqs) = jsonb_array_length(b.product_faqs) - 1) AS one_removed, min(jsonb_array_length(p.product_faqs)) AS min_faqs, count(*) AS rows FROM products p JOIN ${BACKUP_TABLE} b USING (slug);`);
  return lines.join("\n") + "\n";
}

if (process.argv[1]?.endsWith("2026-12-04-product-faq-dedupe.mjs")) {
  writeFileSync(new URL("./2026-12-04-product-faq-dedupe.sql", import.meta.url), buildSql());
  console.log(`Wrote SQL for ${Object.keys(faqDedupe).length} products.`);
}
