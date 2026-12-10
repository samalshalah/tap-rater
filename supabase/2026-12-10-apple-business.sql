BEGIN;
-- Apple Business (Apple Maps) partner connection. New tables only; nothing existing changes.
-- Read by src/lib/apple-business/*. The connection stays off until the Apple keys are set (docs/apple-business.md).

-- Client organizations that shared access with Tap Rater in Apple Business (Settings > Integrations > Partner Access).
CREATE TABLE IF NOT EXISTS apple_business_orgs (
  apple_org_id text PRIMARY KEY,
  legal_name text NOT NULL DEFAULT '',
  state text NOT NULL DEFAULT '',            -- ACTIVE or PENDING, as Apple reports it
  features text[] NOT NULL DEFAULT '{}',     -- e.g. LOCATIONS, BRAND_PROFILES
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  notifications_checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Every Apple location a client shared, and the Tap Rater location it is linked to (linked by an admin).
CREATE TABLE IF NOT EXISTS apple_business_locations (
  apple_org_id text NOT NULL REFERENCES apple_business_orgs(apple_org_id) ON DELETE CASCADE,
  apple_location_id text NOT NULL,
  apple_brand_id text NOT NULL DEFAULT '',
  business_id uuid REFERENCES businesses(id) ON DELETE SET NULL,
  apple_name text NOT NULL DEFAULT '',
  apple_address text NOT NULL DEFAULT '',
  apple_phone text NOT NULL DEFAULT '',
  state text NOT NULL DEFAULT '',            -- SUBMITTED, PROCESSING, PUBLISHED, FAILED, REJECTED
  etag text NOT NULL DEFAULT '',
  place_card_url text NOT NULL DEFAULT '',
  sync_enabled boolean NOT NULL DEFAULT false, -- send Google hours, phone and website to Apple
  sync_status text NOT NULL DEFAULT 'not_linked',
  last_read_at timestamptz,
  last_pushed_at timestamptz,
  last_pushed_hash text,
  last_error text,
  last_error_at timestamptz,
  feedback jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (apple_org_id, apple_location_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS apple_business_locations_business ON apple_business_locations (business_id) WHERE business_id IS NOT NULL;

-- One row per Apple API call, kept 7 days, so Workers & Health can show errors (Apple asks for fewer than one 4xx an hour).
CREATE TABLE IF NOT EXISTS apple_business_requests (
  id bigserial PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  method text NOT NULL,
  path text NOT NULL,
  status integer NOT NULL,
  apple_request_id text,
  error text
);
CREATE INDEX IF NOT EXISTS apple_business_requests_created ON apple_business_requests (created_at);

-- Last result of each sync run.
CREATE TABLE IF NOT EXISTS apple_business_state (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  last_run_at timestamptz,
  last_token_ok_at timestamptz,
  last_error text,
  last_error_at timestamptz
);
INSERT INTO apple_business_state (id) VALUES (true) ON CONFLICT DO NOTHING;
COMMIT;

-- Undo (deploy an app version without the Apple connection first, or the sync just reports the tables missing):
-- BEGIN;
-- DROP TABLE IF EXISTS apple_business_state, apple_business_requests, apple_business_locations, apple_business_orgs;
-- COMMIT;
