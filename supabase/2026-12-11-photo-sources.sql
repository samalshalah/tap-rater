BEGIN;

-- Photos imported from a location's own website (Post brief > Photos from your website, docs/post-briefs.md phase 3).
-- source_url = the image on the site, source_page = the page it was on, label = its alt text. The AI post agent uses
-- source_page and label to pick a photo that matches each post's topic. Uploaded photos leave all three empty.
ALTER TABLE google_profile_photos ADD COLUMN IF NOT EXISTS source_url text CHECK (source_url IS NULL OR source_url ~ '^https://');
ALTER TABLE google_profile_photos ADD COLUMN IF NOT EXISTS source_page text CHECK (source_page IS NULL OR source_page ~ '^https://');
ALTER TABLE google_profile_photos ADD COLUMN IF NOT EXISTS label text CHECK (label IS NULL OR char_length(label) <= 160);
CREATE UNIQUE INDEX IF NOT EXISTS google_profile_photos_source ON google_profile_photos (business_id, source_url) WHERE source_url IS NOT NULL;

COMMIT;

-- Check:
-- SELECT column_name FROM information_schema.columns WHERE table_name='google_profile_photos' AND column_name IN ('source_url','source_page','label'); -- 3 rows

-- Undo:
-- BEGIN;
-- DROP INDEX IF EXISTS google_profile_photos_source;
-- ALTER TABLE google_profile_photos DROP COLUMN IF EXISTS source_url, DROP COLUMN IF EXISTS source_page, DROP COLUMN IF EXISTS label;
-- COMMIT;
