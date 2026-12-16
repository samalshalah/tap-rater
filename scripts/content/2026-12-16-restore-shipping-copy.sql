-- Owner decision 2026-12-16 (later the same day): partly undo 2026-12-16-remove-shipping-copy.sql.
-- Restore descriptions, short descriptions and FAQs, which again say "$6.99, free on 3+ stands".
-- Keep the SEO descriptions (Google's search-result text) free of shipping wording.
-- Skip the 6 inactive products whose old description said "free U.S. shipping", which isn't true.
-- Target: tap-rater / tap-rater-production-20261104 (br-damp-fire-atg7dt22), database neondb.
-- Each update only touches rows that still hold exactly what the removal script produced.
-- Undo:
--   UPDATE products p SET description = b.description, short_description = b.short_description,
--     product_faqs = b.product_faqs, updated_at = now()
--   FROM products_backup_20261216_before_restore b WHERE p.slug = b.slug;

BEGIN;

CREATE TABLE IF NOT EXISTS products_backup_20261216_before_restore AS
  SELECT slug, description, short_description, seo_description, product_faqs FROM products;

UPDATE products p SET description = b.description, updated_at = now()
  FROM products_backup_20261216_shipping_copy b
  WHERE p.slug = b.slug
    AND b.description NOT ILIKE '%free U.S. shipping%'
    AND p.description IS DISTINCT FROM b.description
    AND p.description = replace(replace(b.description,
          ', ships in the U.S. for $6.99 (free on orders of 3 or more stands), and needs no subscription', ' and needs no subscription'),
          ' U.S. shipping is $6.99 per order, and free on orders of 3 or more stands.', '');

UPDATE products p SET short_description = b.short_description, updated_at = now()
  FROM products_backup_20261216_shipping_copy b
  WHERE p.slug = b.slug
    AND p.short_description IS DISTINCT FROM b.short_description
    AND p.short_description = replace(replace(b.short_description,
          ', with free shipping on 3+ stands.', '.'), ' with free shipping on 3+ stands.', '.');

UPDATE products p SET product_faqs = b.product_faqs, updated_at = now()
  FROM products_backup_20261216_shipping_copy b
  WHERE p.slug = b.slug
    AND p.product_faqs IS DISTINCT FROM b.product_faqs
    AND p.product_faqs::text = replace(b.product_faqs::text,
          ' U.S. shipping is $6.99 per order, and free on orders of 3 or more stands.', '');

-- Check: SEO descriptions with shipping wording (expect 0), and how many rows now match the pre-removal backup.
SELECT 'seo with shipping' AS k, count(*) AS v FROM products WHERE seo_description ~* '(\m(ship|ships|shipping)\M|6\.99|3\+ stands)'
UNION ALL SELECT 'descriptions restored', count(*) FROM products p JOIN products_backup_20261216_shipping_copy b USING (slug) WHERE p.description = b.description AND b.description ~* '6\.99'
UNION ALL SELECT 'short restored', count(*) FROM products p JOIN products_backup_20261216_shipping_copy b USING (slug) WHERE p.short_description = b.short_description AND b.short_description ~* '3\+ stands'
UNION ALL SELECT 'faqs restored', count(*) FROM products p JOIN products_backup_20261216_shipping_copy b USING (slug) WHERE p.product_faqs = b.product_faqs AND b.product_faqs::text ~* '6\.99';

COMMIT;
