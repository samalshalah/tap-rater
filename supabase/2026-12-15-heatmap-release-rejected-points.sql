-- Heat map: give back the December scan points that DataForSEO turned away (balance below zero since Dec 7).
-- Only Jurassic Bark has scans. Its 300 December points are held by points that were never accepted:
-- state 'uncertain' with no provider task id, so no DataForSEO task exists and nothing was charged.
-- Run ONLY after the DataForSEO balance is positive (Workers & Health > Heat-map scheduler shows balance > 0).
--
-- 1. The newest scan's turned-away points go back to the queue; the scheduler sends them within 15 minutes.
-- 2. Older scans' turned-away and never-sent points are closed as 'error' (not_sent_balance), so they don't use
--    the month's points ahead of the newest scan.
-- 3. Their point reservations and budget are released.
-- Backups: backup_20261215_rank_points, backup_20261215_usage, backup_20261215_budget. Undo at the bottom.

-- Step 0, read only. Expect only 'uncertain' rows with no task id and these error codes, and 'queued' rows.
-- SELECT r.created_at::date AS scan, p.state, p.error_code, (p.provider_id IS NULL) AS no_task, count(*)
-- FROM local_rank_points p JOIN local_rank_runs r ON r.id=p.run_id
-- WHERE r.business_id='b481204e-13b0-46b3-8df6-82266737dff0' AND r.period>='2026-12-01' AND p.state IN ('uncertain','queued')
-- GROUP BY 1,2,3,4 ORDER BY 1,2;

BEGIN;

CREATE TABLE backup_20261215_rank_points AS
 SELECT p.* FROM local_rank_points p JOIN local_rank_runs r ON r.id=p.run_id
 WHERE r.business_id='b481204e-13b0-46b3-8df6-82266737dff0' AND r.period>='2026-12-01' AND p.state IN ('uncertain','queued');
CREATE TABLE backup_20261215_usage AS
 SELECT * FROM marketing_usage_reservations WHERE business_id='b481204e-13b0-46b3-8df6-82266737dff0' AND service='heatmap' AND month='2026-12-01';
CREATE TABLE backup_20261215_budget AS SELECT * FROM local_rank_budgets WHERE month='2026-12-01';

CREATE TEMP TABLE release_points ON COMMIT DROP AS
 SELECT p.id, p.state, p.reserved_microusd,
  p.run_id=(SELECT id FROM local_rank_runs WHERE business_id='b481204e-13b0-46b3-8df6-82266737dff0' ORDER BY created_at DESC LIMIT 1) AS newest
 FROM backup_20261215_rank_points p
 WHERE (p.state='uncertain' AND p.provider_id IS NULL AND p.error_code IN ('submission_unconfirmed','submission_interrupted','provider_40200','provider_40210'))
  OR p.state='queued';

DELETE FROM marketing_usage_reservations u USING release_points x
 WHERE u.business_id='b481204e-13b0-46b3-8df6-82266737dff0' AND u.service='heatmap' AND u.request_key=x.id::text AND x.state='uncertain';
UPDATE local_rank_budgets SET reserved_microusd=greatest(0,reserved_microusd-(SELECT coalesce(sum(reserved_microusd),0) FROM release_points WHERE state='uncertain'))
 WHERE month='2026-12-01';

UPDATE local_rank_points p SET state='queued',reserved_microusd=0,budget_month=NULL,submitted_at=NULL,error_code=NULL
 FROM release_points x WHERE p.id=x.id AND x.newest AND x.state='uncertain';
UPDATE local_rank_points p SET state='error',reserved_microusd=0,error_code='not_sent_balance'
 FROM release_points x WHERE p.id=x.id AND NOT x.newest;

-- Expect: newest scan all 'queued'; older scans' rows 'error'; points used = the 147 from the Dec 1 scans that
-- finished (real results), leaving 153 of 300 for December: about 3 of the newest scan's 5 keywords.
SELECT (SELECT count(*) FROM release_points WHERE newest) AS newest_requeued,
 (SELECT count(*) FROM release_points WHERE NOT newest) AS older_closed,
 (SELECT coalesce(sum(units),0) FROM marketing_usage_reservations WHERE business_id='b481204e-13b0-46b3-8df6-82266737dff0' AND service='heatmap' AND month='2026-12-01') AS points_used_now;

COMMIT;

-- Undo (only if needed):
-- BEGIN;
-- UPDATE local_rank_points p SET state=b.state,reserved_microusd=b.reserved_microusd,budget_month=b.budget_month,submitted_at=b.submitted_at,error_code=b.error_code
--  FROM backup_20261215_rank_points b WHERE p.id=b.id;
-- INSERT INTO marketing_usage_reservations SELECT * FROM backup_20261215_usage ON CONFLICT DO NOTHING;
-- UPDATE local_rank_budgets g SET reserved_microusd=b.reserved_microusd FROM backup_20261215_budget b WHERE g.month=b.month;
-- COMMIT;
