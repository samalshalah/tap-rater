BEGIN;
-- Heat map scans run once a week (owner decision 2026-12-01). Moves the older "4 scans a month" schedules to weekly.
-- This does not enable any schedule or provider, and starts no scan.
UPDATE local_rank_schedules SET cadence='weekly' WHERE cadence<>'weekly';
ALTER TABLE local_rank_schedules ALTER COLUMN cadence SET DEFAULT 'weekly';
COMMIT;
