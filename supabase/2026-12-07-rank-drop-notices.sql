BEGIN;
-- Ranking-drop emails (src/lib/heatmap-rank-alert-emails.ts) record one row per location and scan in
-- local_pro_notices, so the daily job never emails the same drop twice. Until this runs, the job sends nothing:
-- it claims the row before sending, and the old check rejects the new kind.
ALTER TABLE local_pro_notices DROP CONSTRAINT IF EXISTS local_pro_notices_kind_check;
ALTER TABLE local_pro_notices ADD CONSTRAINT local_pro_notices_kind_check CHECK (kind IN ('holiday','monthly_report','rank_drop'));
COMMIT;

-- Undo (stops ranking-drop emails; run the DELETE first or the old check fails):
-- BEGIN;
-- DELETE FROM local_pro_notices WHERE kind='rank_drop';
-- ALTER TABLE local_pro_notices DROP CONSTRAINT IF EXISTS local_pro_notices_kind_check;
-- ALTER TABLE local_pro_notices ADD CONSTRAINT local_pro_notices_kind_check CHECK (kind IN ('holiday','monthly_report'));
-- COMMIT;
