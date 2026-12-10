BEGIN;
-- Facebook Page connection. New tables only; nothing existing changes.
-- Read by src/lib/facebook-pages/*. Stays off until the Facebook app settings are set (docs/facebook-pages.md).

-- The Facebook Page a client connected to one Tap Rater location. The Page token is encrypted (AES-GCM, GOOGLE_BUSINESS_TOKEN_KEY).
CREATE TABLE IF NOT EXISTS facebook_pages (
  business_id uuid PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
  page_id text NOT NULL UNIQUE CHECK (page_id ~ '^[0-9]{5,25}$'),
  page_name text NOT NULL DEFAULT '',
  page_link text NOT NULL DEFAULT '',
  page_token text NOT NULL,
  connected_by text NOT NULL DEFAULT '',     -- customer who connected it (for support; never shown to others)
  sync_enabled boolean NOT NULL DEFAULT true, -- send Google hours, phone and website to the Page
  sync_status text NOT NULL DEFAULT 'connected',
  last_read_at timestamptz,
  last_pushed_at timestamptz,
  last_pushed_hash text,
  last_error text,
  last_error_at timestamptz,
  detail jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Pages offered after Facebook Login, until the client picks one (kept 30 minutes).
CREATE TABLE IF NOT EXISTS facebook_page_choices (
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  page_id text NOT NULL CHECK (page_id ~ '^[0-9]{5,25}$'),
  page_name text NOT NULL DEFAULT '',
  page_token text NOT NULL,
  can_manage boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (business_id, page_id)
);

-- One row per Graph API call, kept 7 days, for Workers & Health.
CREATE TABLE IF NOT EXISTS facebook_page_requests (
  id bigserial PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  method text NOT NULL,
  path text NOT NULL,
  status integer NOT NULL,
  fb_trace_id text,
  error text
);
CREATE INDEX IF NOT EXISTS facebook_page_requests_created ON facebook_page_requests (created_at);

CREATE TABLE IF NOT EXISTS facebook_pages_state (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  last_run_at timestamptz,
  last_error text,
  last_error_at timestamptz
);
INSERT INTO facebook_pages_state (id) VALUES (true) ON CONFLICT DO NOTHING;
COMMIT;

-- Undo (deploy an app version without the Facebook connection first, or the sync just reports the tables missing):
-- BEGIN;
-- DROP TABLE IF EXISTS facebook_pages_state, facebook_page_requests, facebook_page_choices, facebook_pages;
-- COMMIT;
