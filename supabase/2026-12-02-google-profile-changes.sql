BEGIN;
-- Profile change watch: the latest comparison between Google's live profile and the owner's own version, per location.
CREATE TABLE IF NOT EXISTS google_profile_changes (
 business_id uuid PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
 parent text NOT NULL,
 status text NOT NULL DEFAULT 'clear' CHECK (status IN ('clear','open','restored','accepted')),
 changes jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(changes) = 'array'),
 google_values jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(google_values) = 'object'),
 our_values jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(our_values) = 'object'),
 fingerprint text NOT NULL DEFAULT '',
 detected_at timestamptz,
 checked_at timestamptz NOT NULL DEFAULT now(),
 resolved_at timestamptz,
 resolved_by text
);
CREATE INDEX IF NOT EXISTS google_profile_changes_open ON google_profile_changes (detected_at) WHERE status = 'open';
ALTER TABLE google_profile_changes ENABLE ROW LEVEL SECURITY;
COMMIT;
