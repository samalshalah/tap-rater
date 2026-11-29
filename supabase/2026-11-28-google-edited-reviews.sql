BEGIN;

-- A review the reviewer edited on Google after its reply was approved is finished:
-- shown as "Edited on Google", never posted for the new text, and out of the work queue.
ALTER TABLE google_live_reviews ADD COLUMN IF NOT EXISTS google_edited_at timestamptz;

-- Existing reviews of that kind (approved reply held because the review changed on Google).
UPDATE google_live_reviews
   SET google_edited_at = now(), auto_schedule_cancelled = true, scheduled_at = NULL, scheduled_version = NULL
 WHERE google_edited_at IS NULL
   AND publish_state = 'idle'
   AND approved_version IS NOT NULL
   AND coalesce(data->'reviewReply'->>'comment', '') = ''
   AND last_publish_error = 'The review text, rating, or reply changed on Google. Refresh it before publishing.';

COMMIT;
