-- Multi-Link type page meta description, 2026-12-20 (owner-requested, from the type pages audit).
-- Target: tap-rater / tap-rater-production-20261104 (br-damp-fire-atg7dt22), database neondb.
-- The stand type's SEO description said "up to 10 customer links"; Multi-Link allows up to 20.
-- Changes one row in stand_types (the website-link-stands type): seo_description only.
-- Undo: UPDATE stand_types s SET seo_description = b.seo_description, updated_at = now()
--   FROM stand_types_backup_20261220_multilink b WHERE s.slug = b.slug;

DO $ml$
BEGIN
  CREATE TABLE stand_types_backup_20261220_multilink AS
    SELECT slug, seo_description, updated_at FROM stand_types WHERE seo_description LIKE '%up to 10 customer links%';
  UPDATE stand_types
  SET seo_description = 'Compare Multi-Link ready NFC stands with your logo and QR code. Add a hosted page with up to 20 links you can change anytime, for $9.99 a month.',
      updated_at = now()
  WHERE slug = 'website-link-stands' AND seo_description LIKE '%up to 10 customer links%';
  IF NOT FOUND THEN RAISE EXCEPTION 'website-link-stands has changed since this script was written'; END IF;
END
$ml$;
