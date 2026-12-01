BEGIN;
-- AI visibility: once a week, ChatGPT and Gemini are asked "best <keyword> in <city>" for each heat map keyword.
-- One row per location, keyword, AI and week, so a week is never paid for twice.
CREATE TABLE IF NOT EXISTS ai_visibility_checks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
 keyword text NOT NULL CHECK (length(keyword) BETWEEN 1 AND 300),
 engine text NOT NULL CHECK (engine IN ('chatgpt','gemini')),
 week date NOT NULL,
 mentioned boolean NOT NULL,
 position smallint CHECK (position IS NULL OR position BETWEEN 1 AND 50),
 businesses jsonb NOT NULL DEFAULT '[]'::jsonb,
 sources jsonb NOT NULL DEFAULT '[]'::jsonb,
 answer text NOT NULL DEFAULT '' CHECK (length(answer) <= 8000),
 cost_microusd integer NOT NULL DEFAULT 0 CHECK (cost_microusd >= 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (business_id, keyword, engine, week)
);
CREATE INDEX IF NOT EXISTS ai_visibility_checks_business ON ai_visibility_checks(business_id, week DESC);
CREATE INDEX IF NOT EXISTS ai_visibility_checks_month ON ai_visibility_checks(created_at);
ALTER TABLE ai_visibility_checks ENABLE ROW LEVEL SECURITY;
COMMIT;
