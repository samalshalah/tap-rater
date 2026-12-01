BEGIN;
-- AI visibility also asks Perplexity and Claude.
ALTER TABLE ai_visibility_checks DROP CONSTRAINT IF EXISTS ai_visibility_checks_engine_check;
ALTER TABLE ai_visibility_checks ADD CONSTRAINT ai_visibility_checks_engine_check CHECK (engine IN ('chatgpt','gemini','perplexity','claude'));
COMMIT;
