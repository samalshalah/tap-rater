BEGIN;
-- Post brief: what the AI post writer knows about each location, read from the location's own website
-- (services, products, cities, FAQs, tone) plus the client's choices (hidden items, offers, never mention).
-- New table only; nothing existing changes. Read by src/lib/post-brief/*.

CREATE TABLE IF NOT EXISTS location_post_briefs (
  business_id uuid PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  website_url text NOT NULL DEFAULT '',
  scan_status text NOT NULL DEFAULT 'never' CHECK (scan_status IN ('never','scanning','ready','failed')),
  scan_error text,
  scan_started_at timestamptz,
  scanned_at timestamptz,
  next_scan_at timestamptz,              -- monthly rescan
  pages_read integer NOT NULL DEFAULT 0,
  site jsonb NOT NULL DEFAULT '{}'::jsonb,    -- AI summary of the website (only facts found on the site)
  images jsonb NOT NULL DEFAULT '[]'::jsonb,  -- image candidates found on the site (imported to Google only after approval)
  choices jsonb NOT NULL DEFAULT '{}'::jsonb, -- the client's edits: hidden items, extra services, offers, never mention, notes
  reviewed_at timestamptz,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS location_post_briefs_due ON location_post_briefs (next_scan_at) WHERE scan_status IN ('ready','failed');
ALTER TABLE location_post_briefs ENABLE ROW LEVEL SECURITY;

COMMIT;

-- Undo (removes every saved brief; posts, photos and locations are not affected):
-- DROP TABLE IF EXISTS location_post_briefs;
