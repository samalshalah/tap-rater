BEGIN;

-- Google Posts written in Tap Rater (draft or scheduled), published by the review worker only while
-- Google Profile tools are switched on. One publish attempt per post; failures need a person.
CREATE TABLE IF NOT EXISTS google_profile_posts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
 summary text NOT NULL CHECK (char_length(summary) BETWEEN 1 AND 1500),
 cta_type text CHECK (cta_type IN ('LEARN_MORE','BOOK','ORDER','SHOP','SIGN_UP','CALL')),
 cta_url text CHECK (cta_url IS NULL OR cta_url ~ '^https://'),
 photo_url text CHECK (photo_url IS NULL OR photo_url ~ '^https://'),
 status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','scheduled','publishing','published','failed')),
 scheduled_at timestamptz,
 published_at timestamptz,
 google_name text,
 error text,
 version integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK (status <> 'scheduled' OR scheduled_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS google_profile_posts_business ON google_profile_posts (business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS google_profile_posts_due ON google_profile_posts (scheduled_at) WHERE status = 'scheduled';
ALTER TABLE google_profile_posts ENABLE ROW LEVEL SECURITY;

-- Photos uploaded in Tap Rater for a location, added to Google only while Google Profile tools are on.
CREATE TABLE IF NOT EXISTS google_profile_photos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
 storage_key text NOT NULL,
 public_url text NOT NULL CHECK (public_url ~ '^https://'),
 category text NOT NULL DEFAULT 'ADDITIONAL' CHECK (category IN ('COVER','PROFILE','LOGO','EXTERIOR','INTERIOR','PRODUCT','AT_WORK','FOOD_AND_DRINK','MENU','COMMON_AREA','ROOMS','TEAMS','ADDITIONAL')),
 status text NOT NULL DEFAULT 'saved' CHECK (status IN ('saved','queued','publishing','published','failed')),
 google_name text,
 google_url text,
 error text,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS google_profile_photos_business ON google_profile_photos (business_id, created_at DESC);
ALTER TABLE google_profile_photos ENABLE ROW LEVEL SECURITY;

-- Daily Google performance numbers kept by Tap Rater, so reports can show up to 24 months
-- (Google itself only returns about 18 months).
CREATE TABLE IF NOT EXISTS google_profile_metrics_daily (
 business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 metric text NOT NULL,
 day date NOT NULL,
 value integer NOT NULL CHECK (value >= 0),
 fetched_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (business_id, metric, day)
);
ALTER TABLE google_profile_metrics_daily ENABLE ROW LEVEL SECURITY;

COMMIT;
