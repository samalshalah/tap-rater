-- Owner-requested fix for taprater.com Admin > Offers, 2026-12-15.
-- Target: tap-rater / tap-rater-production-20261104 (br-damp-fire-atg7dt22), database neondb.
-- Since 2026-12-15 the Custom (branded_qr_direct) stand costs $39, the same as Standard, but the saved
-- bundle prices for branded stands still assumed $49 ($132 for 3, $208 for 5).
-- This sets each bundle's branded price to its standard price (default $105 for 3, $166 for 5).
-- Offers stay disabled: this changes prices only, not the enabled flags.
-- Run before deploying the code that lowers the brandedCents maximums to 11700 / 19500.
-- Undo:
--   UPDATE site_content s SET payload = b.payload, updated_at = now()
--     FROM site_content_backup_20261215_offers_bundle b WHERE s.key = b.key;

BEGIN;

CREATE TABLE IF NOT EXISTS site_content_backup_20261215_offers_bundle AS
  SELECT key, payload FROM site_content WHERE key = 'automatic_offers';

UPDATE site_content SET payload = jsonb_set(jsonb_set(payload,
    '{bundle3,brandedCents}', payload->'bundle3'->'standardCents'),
    '{bundle5,brandedCents}', payload->'bundle5'->'standardCents'),
    updated_at = now()
  WHERE key = 'automatic_offers'
    AND ((payload->'bundle3'->>'brandedCents')::int > 11700
      OR (payload->'bundle5'->>'brandedCents')::int > 19500);

-- Check: brandedCents should equal standardCents, and every enabled flag should still be false.
SELECT key,
  payload->'bundle3' AS bundle3,
  payload->'bundle5' AS bundle5,
  payload->'enabled' AS enabled
FROM site_content WHERE key = 'automatic_offers';

COMMIT;
