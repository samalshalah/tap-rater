-- Owner-requested search title fix for taprater.com, 2026-12-05: shorten one product's SEO title.
-- Target: tap-rater / tap-rater-production-20261104 (br-damp-fire-atg7dt22).
-- With the " | Tap Rater" suffix the old title was 66 characters, so Google cut it off. The new one is 60.
-- Content only: products.seo_title on apartments-review-stand. Nothing else changes.
-- Undo: UPDATE products p SET seo_title = b.seo_title, updated_at = now() FROM products_backup_20261205_apartments_seo_title b WHERE p.slug = b.slug
CREATE TABLE IF NOT EXISTS products_backup_20261205_apartments_seo_title AS SELECT slug, seo_title, updated_at FROM products WHERE slug = 'apartments-review-stand';
UPDATE products SET seo_title = 'Custom Apartments.com Review Stand with NFC & QR', updated_at = now() WHERE slug = 'apartments-review-stand' AND seo_title = 'Custom Apartments.com Review Stand with Logo, NFC & QR';
SELECT p.slug, b.seo_title AS old_title, p.seo_title AS new_title, length(p.seo_title) AS len FROM products p JOIN products_backup_20261205_apartments_seo_title b USING (slug);
