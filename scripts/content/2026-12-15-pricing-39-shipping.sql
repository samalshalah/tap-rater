-- Owner-approved pricing and shipping change for taprater.com, 2026-12-15.
-- Target: tap-rater / tap-rater-production-20261104 (br-damp-fire-atg7dt22), database neondb.
--   * Custom Stand (branded_qr_direct) $49 -> $39 in product_options, product_option_templates and products.base_price_cents.
--   * Shipping: $6.99 flat, free on orders of 3 or more stands (shipping_settings.freeShippingMinStands = 3).
--   * No country-wide free shipping and no automatic bundles/discounts (automatic_offers all disabled).
--   * Product copy: remove "ships free" / "$49" claims from descriptions, short and SEO descriptions, FAQs.
-- Read-only audit run on 2026-12-15 before writing this script found:
--   60 branded_qr_direct options at 4900; templates branded_qr_direct 4900, hosted_multilink 4900;
--   52 active + 6 inactive products with base_price_cents 4900;
--   51 descriptions "ships free in the U.S., and needs no subscription", 1 (google-review-stand) "ships free to U.S. addresses, with no minimum";
--   52 short descriptions "with free U.S. shipping."; 51 SEO descriptions "Free U.S. shipping." (max length 155);
--   2 FAQ answers (google-review-stand $49 + free shipping; ratemds-review-stand "Stands ship free within the U.S.");
--   shipping_settings flat 1200; automatic_offers shipping.freeCountryCodes ["US"].
-- Every update only touches rows that still hold the value it replaces. Run as one transaction.
-- Undo (prices and copy):
--   UPDATE product_options o SET price_cents = b.price_cents, updated_at = now() FROM product_options_backup_20261215_pricing b WHERE o.id = b.id;
--   UPDATE product_option_templates t SET price_cents = b.price_cents FROM product_option_templates_backup_20261215_pricing b WHERE t.option_code = b.option_code;
--   UPDATE products p SET base_price_cents = b.base_price_cents, description = b.description, short_description = b.short_description,
--     seo_description = b.seo_description, product_faqs = b.product_faqs, updated_at = now() FROM products_backup_20261215_pricing b WHERE p.slug = b.slug;
--   UPDATE site_content s SET payload = b.payload, updated_at = now() FROM site_content_backup_20261215_pricing b WHERE s.key = b.key;

BEGIN;

CREATE TABLE IF NOT EXISTS products_backup_20261215_pricing AS
  SELECT slug, base_price_cents, description, short_description, seo_description, product_faqs FROM products;
CREATE TABLE IF NOT EXISTS product_options_backup_20261215_pricing AS
  SELECT id, product_slug, option_code, price_cents FROM product_options;
CREATE TABLE IF NOT EXISTS product_option_templates_backup_20261215_pricing AS
  SELECT option_code, price_cents FROM product_option_templates;
CREATE TABLE IF NOT EXISTS site_content_backup_20261215_pricing AS
  SELECT key, payload FROM site_content WHERE key IN ('shipping_settings', 'automatic_offers');

-- 1. Prices: $49 -> $39.
UPDATE product_options SET price_cents = 3900, updated_at = now()
  WHERE option_code = 'branded_qr_direct' AND price_cents = 4900;
UPDATE product_option_templates SET price_cents = 3900
  WHERE option_code IN ('branded_qr_direct', 'hosted_multilink') AND price_cents = 4900;
UPDATE products SET base_price_cents = 3900, updated_at = now()
  WHERE base_price_cents = 4900;

-- 2. Product copy.
UPDATE products SET description = replace(description,
    'ships free in the U.S., and needs no subscription',
    'ships in the U.S. for $6.99 (free on orders of 3 or more stands), and needs no subscription'), updated_at = now()
  WHERE description LIKE '%ships free in the U.S., and needs no subscription%';
UPDATE products SET description = replace(description,
    'Each stand is printed in the USA and ships free to U.S. addresses, with no minimum.',
    'Each stand is printed in the USA. U.S. shipping is $6.99 per order, and free on orders of 3 or more stands.'), updated_at = now()
  WHERE description LIKE '%Each stand is printed in the USA and ships free to U.S. addresses, with no minimum.%';
UPDATE products SET short_description = replace(short_description,
    'with free U.S. shipping.', 'with free shipping on 3+ stands.'), updated_at = now()
  WHERE short_description LIKE '%with free U.S. shipping.%';
UPDATE products SET seo_description = replace(seo_description,
    'Free U.S. shipping.', 'Ships free on 3+ stands.'), updated_at = now()
  WHERE seo_description LIKE '%Free U.S. shipping.%';
UPDATE products SET seo_description = regexp_replace(seo_description,
    '(with )?free U\.S\. shipping', 'free shipping on 3+ stands', 'gi'), updated_at = now()
  WHERE seo_description ~* 'free U\.S\. shipping';
UPDATE products SET product_faqs = replace(product_faqs::text,
    'The custom Direct stand is $49 as a one-time purchase, with free U.S. shipping and no minimum.',
    'The custom Direct stand is $39 as a one-time purchase. U.S. shipping is $6.99 per order, and free on orders of 3 or more stands.')::jsonb,
    updated_at = now()
  WHERE product_faqs::text LIKE '%The custom Direct stand is $49 as a one-time purchase, with free U.S. shipping and no minimum.%';
UPDATE products SET product_faqs = replace(product_faqs::text,
    'Stands ship free within the U.S., so contact us before ordering for a practice elsewhere.',
    'Stands ship within the U.S., so contact us before ordering for a practice elsewhere.')::jsonb,
    updated_at = now()
  WHERE product_faqs::text LIKE '%Stands ship free within the U.S., so contact us before ordering for a practice elsewhere.%';

-- 3. Shipping settings: $6.99 flat, free from 3 stands.
UPDATE site_content SET payload = payload || jsonb_build_object(
    'shippingMode', 'flat',
    'flatShippingAmountCents', 699,
    'freeShippingMinStands', 3,
    'customerFacingShippingNote', '$6.99 flat shipping on US orders. Free shipping on 3+ stands.'),
    updated_at = now()
  WHERE key = 'shipping_settings';

-- 4. Offers: no country-wide free shipping, no spend threshold, no automatic discounts or bundles.
UPDATE site_content SET payload = jsonb_set(jsonb_set(jsonb_set(jsonb_set(jsonb_set(jsonb_set(jsonb_set(payload,
    '{enabled}', 'false'),
    '{second,enabled}', 'false'),
    '{bundle3,enabled}', 'false'),
    '{bundle5,enabled}', 'false'),
    '{upgrade,enabled}', 'false'),
    '{shipping,enabled}', 'false'),
    '{shipping,freeCountryCodes}', '[]'),
    updated_at = now()
  WHERE key = 'automatic_offers';

-- 5. Check: every count below should be 0, and the settings rows should show the new values.
SELECT 'options still 4900' k, count(*)::text v FROM product_options WHERE option_code = 'branded_qr_direct' AND price_cents = 4900
UNION ALL SELECT 'templates still 4900', count(*)::text FROM product_option_templates WHERE price_cents = 4900
UNION ALL SELECT 'products still 4900', count(*)::text FROM products WHERE base_price_cents = 4900
UNION ALL SELECT 'active products with free-shipping or $49 copy', count(*)::text FROM products
  WHERE is_active AND (coalesce(description,'') || coalesce(short_description,'') || coalesce(seo_description,'') || coalesce(product_faqs::text,''))
    ~* '(ships? free|free u\.?s\.? shipping|no minimum|\$49\M)'
UNION ALL SELECT 'shipping_settings', payload::text FROM site_content WHERE key = 'shipping_settings'
UNION ALL SELECT 'automatic_offers.shipping', (payload->'shipping')::text FROM site_content WHERE key = 'automatic_offers';

COMMIT;
