-- Re-queue the 4–5★ Google reviews held for manual approval on one account, customer 8ed8e0ad-1fdb-46b0-ad73-1900515a423c (63 on 2026-12-07).
-- Their AI replies failed the automatic quality check (2 others stopped after a Google posting error), so they were never
-- posted and nothing alerted the owner.
-- Run AFTER supabase/2026-12-07-review-draft-retries.sql and after the app version that posts style-only 4–5★
-- replies is live. Only locations with automatic 4★/5★ replies switched on are touched.
BEGIN;

CREATE TABLE google_live_reviews_requeue_backup_20261207 AS
SELECT r.id, r.business_id, r.version, r.draft, r.draft_generated_at, r.auto_schedule_cancelled, r.archived_automatic_draft,
       r.auto_attempt_at, r.auto_draft_retries, r.scheduled_at, r.scheduled_version, r.schedule_consent_at, r.schedule_failures,
       r.last_publish_error, r.old_reply_requested_at, now() AS backed_up_at
FROM google_live_reviews r
JOIN google_review_links l ON l.business_id = r.business_id
JOIN businesses b ON b.id = l.business_id AND b.customer_id = l.customer_id
JOIN customers c ON c.id = b.customer_id
WHERE c.id = '8ed8e0ad-1fdb-46b0-ad73-1900515a423c'
  AND l.enabled AND l.ai_consent AND l.auto_enabled AND l.consent_at IS NOT NULL
  AND ((r.data->>'starRating' = 'FOUR' AND l.auto_four) OR (r.data->>'starRating' = 'FIVE' AND l.auto_five))
  AND coalesce(r.data->'reviewReply'->>'comment', '') = ''
  AND (r.auto_schedule_cancelled OR (r.scheduled_at IS NULL AND r.last_publish_error IS NOT NULL)) AND r.publish_state = 'idle' AND NOT r.suspected_spam AND r.approved_version IS NULL;
ALTER TABLE google_live_reviews_requeue_backup_20261207 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON google_live_reviews_requeue_backup_20261207 FROM PUBLIC;

-- 1) Held replies that already have a draft: schedule them, newest review first, 15 minutes apart per location.
--    Reviews older than the location's autopilot consent are marked as history requests (the worker's existing rule).
WITH held AS (
  SELECT k.id, row_number() OVER (PARTITION BY k.business_id ORDER BY NULLIF(r.data->>'createTime', '')::timestamptz DESC, k.id) AS turn
  FROM google_live_reviews_requeue_backup_20261207 k JOIN google_live_reviews r ON r.id = k.id
  WHERE k.draft <> ''
)
UPDATE google_live_reviews r SET
  auto_schedule_cancelled = false, archived_automatic_draft = false, last_publish_error = NULL, schedule_failures = 0,
  old_reply_requested_at = CASE WHEN NULLIF(r.data->>'createTime', '')::timestamptz > l.consent_at THEN r.old_reply_requested_at
                                ELSE coalesce(r.old_reply_requested_at, now()) END,
  scheduled_at = now() + interval '5 minutes' + (held.turn - 1) * interval '15 minutes',
  scheduled_version = r.version, schedule_consent_at = l.consent_at
FROM held, google_review_links l
WHERE r.id = held.id AND l.business_id = r.business_id
  AND r.publish_state = 'idle' AND r.draft <> '' AND coalesce(r.data->'reviewReply'->>'comment', '') = '';

-- 2) Held reviews with an empty draft: send them back to the AI drafter (which now posts style-only 4–5★ replies
--    and retries the rest daily, up to 3 times).
UPDATE google_live_reviews r SET
  auto_schedule_cancelled = false, archived_automatic_draft = false, last_publish_error = NULL, schedule_failures = 0,
  draft_generated_at = NULL, auto_attempt_at = NULL, auto_draft_retries = 0,
  old_reply_requested_at = CASE WHEN NULLIF(r.data->>'createTime', '')::timestamptz > l.consent_at THEN r.old_reply_requested_at ELSE now() END
FROM google_live_reviews_requeue_backup_20261207 k, google_review_links l
WHERE r.id = k.id AND k.draft = '' AND l.business_id = r.business_id
  AND r.publish_state = 'idle' AND r.draft = '' AND coalesce(r.data->'reviewReply'->>'comment', '') = '';

COMMIT;

-- Undo (only for reviews not yet posted; a reply already on Google has to be removed there):
-- BEGIN;
-- UPDATE google_live_reviews r SET draft_generated_at = k.draft_generated_at, auto_schedule_cancelled = k.auto_schedule_cancelled,
--   archived_automatic_draft = k.archived_automatic_draft, auto_attempt_at = k.auto_attempt_at, auto_draft_retries = k.auto_draft_retries,
--   scheduled_at = k.scheduled_at, scheduled_version = k.scheduled_version, schedule_consent_at = k.schedule_consent_at,
--   schedule_failures = k.schedule_failures, last_publish_error = k.last_publish_error, old_reply_requested_at = k.old_reply_requested_at
-- FROM google_live_reviews_requeue_backup_20261207 k WHERE r.id = k.id AND r.publish_state = 'idle';
-- COMMIT;
