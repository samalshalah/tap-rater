-- Owner-authorized SEO title update for taprater.com on 2026-12-04.
-- Target: tap-rater / tap-rater-production-20261104 (br-damp-fire-atg7dt22).
-- Content only: seo_title and seo_description of one product. No prices, images, SKUs or options.
-- The page title should lead with the searched phrase "Google Review Stand" (Search Console: avg. position 34.7),
-- while keeping "custom" (position 7.8 for "custom google review stand").
-- Undo:
--   UPDATE products p SET seo_title = b.seo_title, seo_description = b.seo_description, updated_at = now()
--   FROM products_backup_20261204_google b WHERE p.id = b.id;
CREATE TABLE IF NOT EXISTS products_backup_20261204_google AS
  SELECT * FROM products WHERE slug = 'google-review-stand';

DO $seo$
BEGIN
  UPDATE products
  SET seo_title = 'Google Review Stand with NFC & QR | Custom Logo',
      seo_description = 'Google review stand with NFC tap and QR code, custom printed with your logo. Large 6.5 × 4.25 inch acrylic, printed in the USA. Free U.S. shipping.',
      updated_at = now()
  WHERE slug = 'google-review-stand' AND seo_title = 'Custom Google Review Stand | Printed in USA';
  IF NOT FOUND THEN RAISE EXCEPTION 'Expected products row has changed; inspect before applying SEO title'; END IF;
END
$seo$;
