-- Owner decision 2026-12-16: search-result (SEO) text doesn't mention shipping; other copy states the true rule.
-- Shipping is $6.99 flat per U.S. order, free on 3+ stands. "Free U.S. shipping" is no longer true.
-- Target: tap-rater / tap-rater-production-20261104 (br-damp-fire-atg7dt22), database neondb.
-- Read-only audit on 2026-12-16: only stand_types 'review-stands' still claimed free U.S. shipping
--   (description, short_description, seo_description). business_uses had none.
-- Undo:
--   UPDATE stand_types s SET description = b.description, short_description = b.short_description,
--     seo_description = b.seo_description, updated_at = now()
--   FROM stand_types_backup_20261216_shipping_copy b WHERE s.slug = b.slug;

BEGIN;

CREATE TABLE IF NOT EXISTS stand_types_backup_20261216_shipping_copy AS
  SELECT slug, description, short_description, seo_description FROM stand_types;

UPDATE stand_types SET seo_description = replace(seo_description, ' Free U.S. shipping.', ''), updated_at = now()
  WHERE seo_description LIKE '% Free U.S. shipping.%';
UPDATE stand_types SET description = replace(description,
    'printed in the USA with free U.S. shipping.', 'printed in the USA, with free shipping on 3+ stands.'), updated_at = now()
  WHERE description LIKE '%printed in the USA with free U.S. shipping.%';
UPDATE stand_types SET short_description = replace(short_description,
    'printed in the USA with free U.S. shipping.', 'printed in the USA, with free shipping on 3+ stands.'), updated_at = now()
  WHERE short_description LIKE '%printed in the USA with free U.S. shipping.%';

-- Check: 0 rows still claiming free U.S. shipping, and 0 SEO descriptions mentioning shipping.
SELECT slug, seo_description FROM stand_types
  WHERE (coalesce(description,'') || coalesce(short_description,'') || coalesce(seo_description,'')) ~* '(free u\.s\. shipping|ships free)'
     OR seo_description ~* '(\m(ship|ships|shipping)\M|6\.99|3\+ stands)';

COMMIT;
