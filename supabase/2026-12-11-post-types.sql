BEGIN;

-- Google Event and Offer posts (docs/post-briefs.md): the post's type and its title, dates, times, coupon code,
-- terms and redeem link. Existing posts stay 'STANDARD' (an Update).
ALTER TABLE google_profile_posts ADD COLUMN IF NOT EXISTS post_type text NOT NULL DEFAULT 'STANDARD'
 CHECK (post_type IN ('STANDARD','EVENT','OFFER'));
ALTER TABLE google_profile_posts ADD COLUMN IF NOT EXISTS post_event jsonb
 CHECK (post_event IS NULL OR (jsonb_typeof(post_event) = 'object' AND length(post_event::text) <= 4000));

-- AI post agent: shopping days (off by default) and awareness days for the location's industry (on by default).
ALTER TABLE location_post_agents ADD COLUMN IF NOT EXISTS shopping_days boolean NOT NULL DEFAULT false;
ALTER TABLE location_post_agents ADD COLUMN IF NOT EXISTS industry_days boolean NOT NULL DEFAULT true;

COMMIT;

-- Check:
-- SELECT column_name FROM information_schema.columns WHERE table_name='google_profile_posts' AND column_name IN ('post_type','post_event'); -- 2 rows
-- SELECT column_name FROM information_schema.columns WHERE table_name='location_post_agents' AND column_name IN ('shopping_days','industry_days'); -- 2 rows
-- SELECT post_type, count(*) FROM google_profile_posts GROUP BY 1; -- all STANDARD

-- Undo:
-- BEGIN;
-- ALTER TABLE google_profile_posts DROP COLUMN IF EXISTS post_event, DROP COLUMN IF EXISTS post_type;
-- ALTER TABLE location_post_agents DROP COLUMN IF EXISTS shopping_days, DROP COLUMN IF EXISTS industry_days;
-- COMMIT;
