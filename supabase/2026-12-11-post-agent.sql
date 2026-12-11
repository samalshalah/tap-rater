BEGIN;

-- AI post agent (docs/post-briefs.md, phase 2): per-location settings. Off until the client switches it on.
-- Each draft uses 1 AI unit of the location's monthly allowance.
CREATE TABLE IF NOT EXISTS location_post_agents (
 business_id uuid PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
 customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
 enabled boolean NOT NULL DEFAULT false,
 cadence text NOT NULL DEFAULT 'three_a_week' CHECK (cadence IN ('weekly','three_a_week','every_other_day','daily')),
 approval text NOT NULL DEFAULT 'approve' CHECK (approval IN ('approve','auto_48h','auto')),
 post_hour smallint NOT NULL DEFAULT 10 CHECK (post_hour BETWEEN 6 AND 20),
 time_zone text NOT NULL DEFAULT 'America/New_York' CHECK (time_zone IN ('America/New_York','America/Chicago','America/Denver','America/Phoenix','America/Los_Angeles','America/Anchorage','Pacific/Honolulu')),
 holidays boolean NOT NULL DEFAULT true,
 cta_type text DEFAULT 'LEARN_MORE' CHECK (cta_type IS NULL OR cta_type IN ('LEARN_MORE','BOOK','ORDER','SHOP','SIGN_UP','CALL')),
 next_plan_at timestamptz,
 planning_started_at timestamptz,
 last_planned_at timestamptz,
 last_error text,
 version integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS location_post_agents_due ON location_post_agents (next_plan_at) WHERE enabled;
ALTER TABLE location_post_agents ENABLE ROW LEVEL SECURITY;

-- Agent drafts live with the other Google posts. 'review' = waiting for approval; 'skipped' = the client said no
-- (kept so the agent doesn't refill that day or reuse the topic straight away).
ALTER TABLE google_profile_posts ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','agent'));
ALTER TABLE google_profile_posts ADD COLUMN IF NOT EXISTS agent_topic text;
ALTER TABLE google_profile_posts ADD COLUMN IF NOT EXISTS agent_kind text;
ALTER TABLE google_profile_posts ADD COLUMN IF NOT EXISTS auto_approve_at timestamptz;
ALTER TABLE google_profile_posts DROP CONSTRAINT IF EXISTS google_profile_posts_status_check;
ALTER TABLE google_profile_posts ADD CONSTRAINT google_profile_posts_status_check
 CHECK (status IN ('draft','review','scheduled','publishing','published','failed','skipped'));
CREATE INDEX IF NOT EXISTS google_profile_posts_auto_approve ON google_profile_posts (auto_approve_at) WHERE status = 'review';

COMMIT;

-- Check:
-- SELECT count(*) FROM information_schema.columns WHERE table_name='location_post_agents';          -- 16
-- SELECT column_name FROM information_schema.columns WHERE table_name='google_profile_posts'
--  AND column_name IN ('source','agent_topic','agent_kind','auto_approve_at');                        -- 4 rows
-- SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname='google_profile_posts_status_check';

-- Undo:
-- BEGIN;
-- DELETE FROM google_profile_posts WHERE status IN ('review','skipped');
-- ALTER TABLE google_profile_posts DROP CONSTRAINT IF EXISTS google_profile_posts_status_check;
-- ALTER TABLE google_profile_posts ADD CONSTRAINT google_profile_posts_status_check CHECK (status IN ('draft','scheduled','publishing','published','failed'));
-- DROP INDEX IF EXISTS google_profile_posts_auto_approve;
-- ALTER TABLE google_profile_posts DROP COLUMN IF EXISTS source, DROP COLUMN IF EXISTS agent_topic, DROP COLUMN IF EXISTS agent_kind, DROP COLUMN IF EXISTS auto_approve_at;
-- DROP TABLE IF EXISTS location_post_agents;
-- COMMIT;
