BEGIN;
-- Daily counters for paid public APIs (e.g. the free review link generator's Google search), so bots
-- spread across many addresses can't run up charges. One row per day and API.
CREATE TABLE IF NOT EXISTS public_api_daily_usage (
 day date NOT NULL,
 api text NOT NULL CHECK (length(api) BETWEEN 1 AND 60),
 count int NOT NULL DEFAULT 0 CHECK (count >= 0),
 PRIMARY KEY (day, api)
);
ALTER TABLE public_api_daily_usage ENABLE ROW LEVEL SECURITY;
COMMIT;
