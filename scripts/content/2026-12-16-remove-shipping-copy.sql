-- Owner decision 2026-12-16: stand copy does not mention shipping. Shipping is added at checkout.
-- Shipping itself is unchanged: $6.99 flat per U.S. order, free on 3+ stands (shipping_settings).
-- Target: tap-rater / tap-rater-production-20261104 (br-damp-fire-atg7dt22), database neondb.
-- Read-only dry run on 2026-12-16 found, after the 2026-12-15 pricing script:
--   52 active descriptions "..., ships in the U.S. for $6.99 (free on orders of 3 or more stands), and needs no subscription"
--     (google-review-stand: " U.S. shipping is $6.99 per order, and free on orders of 3 or more stands.");
--   6 inactive descriptions "ready to use, with free U.S. shipping and no subscription.";
--   58 short descriptions "..., with free shipping on 3+ stands." (google-review-stand: "... with free shipping on 3+ stands.");
--   58 SEO descriptions " Ships free on 3+ stands." (yelp-review-stand: "printed in the USA free shipping on 3+ stands.");
--   1 FAQ answer (google-review-stand) with " U.S. shipping is $6.99 per order, and free on orders of 3 or more stands."
-- Every update only touches rows that still hold the text it replaces. Run as one transaction.
-- Undo:
--   UPDATE products p SET description = b.description, short_description = b.short_description,
--     seo_description = b.seo_description, product_faqs = b.product_faqs, updated_at = now()
--   FROM products_backup_20261216_shipping_copy b WHERE p.slug = b.slug;

BEGIN;

CREATE TABLE IF NOT EXISTS products_backup_20261216_shipping_copy AS
  SELECT slug, description, short_description, seo_description, product_faqs FROM products;

UPDATE products SET description = replace(description,
    ', ships in the U.S. for $6.99 (free on orders of 3 or more stands), and needs no subscription',
    ' and needs no subscription'), updated_at = now()
  WHERE description LIKE '%, ships in the U.S. for $6.99 (free on orders of 3 or more stands), and needs no subscription%';
UPDATE products SET description = replace(description,
    ' U.S. shipping is $6.99 per order, and free on orders of 3 or more stands.', ''), updated_at = now()
  WHERE description LIKE '% U.S. shipping is $6.99 per order, and free on orders of 3 or more stands.%';
UPDATE products SET description = replace(description,
    'with free U.S. shipping and no subscription.', 'with no subscription.'), updated_at = now()
  WHERE description LIKE '%with free U.S. shipping and no subscription.%';

UPDATE products SET short_description = replace(short_description,
    ', with free shipping on 3+ stands.', '.'), updated_at = now()
  WHERE short_description LIKE '%, with free shipping on 3+ stands.%';
UPDATE products SET short_description = replace(short_description,
    ' with free shipping on 3+ stands.', '.'), updated_at = now()
  WHERE short_description LIKE '% with free shipping on 3+ stands.%';

UPDATE products SET seo_description = replace(seo_description,
    ' Ships free on 3+ stands.', ''), updated_at = now()
  WHERE seo_description LIKE '% Ships free on 3+ stands.%';
UPDATE products SET seo_description = replace(seo_description,
    ' free shipping on 3+ stands.', '.'), updated_at = now()
  WHERE seo_description LIKE '% free shipping on 3+ stands.%';

UPDATE products SET product_faqs = replace(product_faqs::text,
    ' U.S. shipping is $6.99 per order, and free on orders of 3 or more stands.', '')::jsonb, updated_at = now()
  WHERE product_faqs::text LIKE '% U.S. shipping is $6.99 per order, and free on orders of 3 or more stands.%';

-- Check: 0 rows of copy that still state a shipping price or free shipping.
SELECT slug, is_active FROM products
  WHERE (coalesce(description,'') || coalesce(short_description,'') || coalesce(seo_description,'') || coalesce(product_faqs::text,''))
    ~* '(6\.99|3\+ stands|3 or more stands|ships? free|free (u\.s\. )?shipping|shipping is)';

COMMIT;
