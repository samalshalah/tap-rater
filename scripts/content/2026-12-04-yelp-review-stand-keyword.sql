-- Yelp Review Stand: restore the product's primary keyword (2026-12-04).
-- Target: tap-rater / tap-rater-production-20261104 (br-damp-fire-atg7dt22), database neondb.
-- Changes one row (slug yelp-review-stand): title, seo_title, seo_description and the main photo's alt text.
-- Slug, SKU, Merchant Center ID, price, images and order history are not touched.
-- Customer-facing copy stays within Yelp's guideline that businesses never ask for reviews:
-- the page description, FAQs and setup text are unchanged and still describe finding the business on Yelp.
--
-- Run 1 first and keep its output. Run 2 to apply. Run 3 only to undo.

-- 1. Backup (read-only): record the current values.
SELECT slug, sku, title, seo_title, seo_description, images->0 AS main_image, updated_at
FROM products WHERE slug = 'yelp-review-stand';

-- 2. Apply. A full copy of the row is kept in products_backup_20261204 first.
DO $yelp$
BEGIN
  CREATE TABLE IF NOT EXISTS products_backup_20261204 AS SELECT * FROM products WITH NO DATA;
  INSERT INTO products_backup_20261204 SELECT * FROM products WHERE slug = 'yelp-review-stand';

  UPDATE products
  SET title = 'Custom Yelp Review Stand with Your Logo & QR Code',
      seo_title = 'Custom Yelp Review Stand – NFC & QR Code',
      seo_description = 'Custom Yelp review stand with your logo, NFC tap and QR code. Large acrylic countertop display, printed in the USA with free U.S. shipping.',
      images = jsonb_set(images, '{0,alt}', to_jsonb('Custom Yelp Review Stand with business logo, NFC and QR code'::text)),
      updated_at = now()
  WHERE slug = 'yelp-review-stand'
    AND title = 'Custom Yelp Stand with Your Logo & QR Code'
    AND images->0->>'src' = '/product-galleries/custom-v3/yelp-review-stand/01-white-background-angled.webp';
  IF NOT FOUND THEN RAISE EXCEPTION 'The Yelp row has changed since this script was written; inspect it before applying'; END IF;
END
$yelp$;

-- 3. Undo (only if needed): restore the saved row's values.
-- UPDATE products p SET title = b.title, seo_title = b.seo_title, seo_description = b.seo_description, images = b.images, updated_at = now()
-- FROM (SELECT * FROM products_backup_20261204 WHERE slug = 'yelp-review-stand' ORDER BY updated_at DESC LIMIT 1) b
-- WHERE p.slug = 'yelp-review-stand';
