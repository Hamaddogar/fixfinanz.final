-- TeamPro: allow anonymous submissions
-- Changes:
-- - survey_results.employee_id becomes nullable
-- - add survey_results.respondent_key (unique per survey)
-- - replace UNIQUE(survey_id, employee_id) with UNIQUE(survey_id, respondent_key)

ALTER TABLE survey_results
  ADD COLUMN IF NOT EXISTS respondent_key TEXT;

-- Make employee_id nullable for anonymous responses
ALTER TABLE survey_results
  ALTER COLUMN employee_id DROP NOT NULL;

-- Backfill respondent_key for existing rows (use employee_id)
UPDATE survey_results
SET respondent_key = COALESCE(respondent_key, employee_id::text)
WHERE respondent_key IS NULL;

ALTER TABLE survey_results
  ALTER COLUMN respondent_key SET NOT NULL;

-- Drop old unique constraint (name may differ, so drop via IF EXISTS for common naming patterns)
ALTER TABLE survey_results
  DROP CONSTRAINT IF EXISTS survey_results_survey_id_employee_id_key;

ALTER TABLE survey_results
  DROP CONSTRAINT IF EXISTS survey_results_unique_employee;

-- Add new unique constraint for anonymous / per-browser dedupe
ALTER TABLE survey_results
  ADD CONSTRAINT survey_results_unique_respondent
  UNIQUE (survey_id, respondent_key);

CREATE INDEX IF NOT EXISTS idx_survey_results_respondent_key
  ON survey_results(respondent_key);
