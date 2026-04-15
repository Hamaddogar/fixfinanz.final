-- TeamPro: System Standard Form
-- Requirements:
-- - Each ceo_company must always have exactly one "standard" form
-- - It is auto-created when a company is created
-- - It cannot be deleted
-- - It is editable, but can be reset to hardcoded default questions

-- 1) Flag standard forms
ALTER TABLE ceo_forms
  ADD COLUMN IF NOT EXISTS is_standard BOOLEAN NOT NULL DEFAULT FALSE;

-- Ensure only one standard form per company
CREATE UNIQUE INDEX IF NOT EXISTS ux_ceo_forms_one_standard_per_company
  ON ceo_forms(company_id)
  WHERE is_standard = TRUE;

-- 2) Helper: build standard steps JSON
-- 3 Hardcoded Questions (rating 1-5, required)
CREATE OR REPLACE FUNCTION teampro_build_standard_steps()
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  q1_id TEXT := gen_random_uuid()::text;
  q2_id TEXT := gen_random_uuid()::text;
  q3_id TEXT := gen_random_uuid()::text;
  step_id TEXT := gen_random_uuid()::text;
BEGIN
  RETURN jsonb_build_array(
    jsonb_build_object(
      'id', step_id,
      'title', 'TeamPro Standard',
      'components', jsonb_build_array(
        jsonb_build_object(
          'id', q1_id,
          'type', 'rating',
          'label', 'Sind unsere Abläufe gut organisiert?',
          'text', 'Sind unsere Abläufe gut organisiert?',
          'required', TRUE
        ),
        jsonb_build_object(
          'id', q2_id,
          'type', 'rating',
          'label', 'Kommuniziert die Führung offen und klar?',
          'text', 'Kommuniziert die Führung offen und klar?',
          'required', TRUE
        ),
        jsonb_build_object(
          'id', q3_id,
          'type', 'rating',
          'label', 'Fühlst du dich für deine Arbeit wertgeschätzt?',
          'text', 'Fühlst du dich für deine Arbeit wertgeschätzt?',
          'required', TRUE
        )
      )
    )
  );
END;
$$;

-- 3) Trigger: when a company is created, auto-create the standard form
CREATE OR REPLACE FUNCTION teampro_create_standard_form_for_company()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- If a standard form already exists for this company, do nothing
  IF EXISTS (SELECT 1 FROM ceo_forms WHERE company_id = NEW.id AND is_standard = TRUE) THEN
    RETURN NEW;
  END IF;

  INSERT INTO ceo_forms (
    ceo_id,
    company_id,
    name,
    description,
    steps,
    settings,
    is_standard
  ) VALUES (
    NEW.created_by,
    NEW.id,
    'TeamPro Standard Form',
    'Standard employee survey',
    teampro_build_standard_steps(),
    jsonb_build_object('theme', 'clean'),
    TRUE
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_teampro_create_standard_form ON ceo_companies;
CREATE TRIGGER trg_teampro_create_standard_form
AFTER INSERT ON ceo_companies
FOR EACH ROW
EXECUTE FUNCTION teampro_create_standard_form_for_company();

-- 4) Backfill: ensure existing companies have a standard form
INSERT INTO ceo_forms (ceo_id, company_id, name, description, steps, settings, is_standard)
SELECT
  c.created_by,
  c.id,
  'TeamPro Standard Form',
  'Standard employee survey',
  teampro_build_standard_steps(),
  jsonb_build_object('theme', 'clean'),
  TRUE
FROM ceo_companies c
WHERE NOT EXISTS (
  SELECT 1 FROM ceo_forms f WHERE f.company_id = c.id AND f.is_standard = TRUE
);