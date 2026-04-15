-- TeamPro tables: ceo_forms, ceo_surveys, survey_results

-- ceo_forms: reusable survey form definitions built by CEOs
CREATE TABLE IF NOT EXISTS ceo_forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ceo_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES ceo_companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  steps JSONB NOT NULL,
  settings JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ceo_forms_ceo_id ON ceo_forms(ceo_id);
CREATE INDEX IF NOT EXISTS idx_ceo_forms_company_id ON ceo_forms(company_id);

-- ceo_surveys: monthly survey instances for a company
CREATE TABLE IF NOT EXISTS ceo_surveys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id UUID NOT NULL REFERENCES ceo_forms(id) ON DELETE RESTRICT,
  company_id UUID NOT NULL REFERENCES ceo_companies(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  month DATE NOT NULL,
  token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
  submissions_count INTEGER NOT NULL DEFAULT 0,
  average_rating NUMERIC(3,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(company_id, month)
);

CREATE INDEX IF NOT EXISTS idx_ceo_surveys_company_id ON ceo_surveys(company_id);
CREATE INDEX IF NOT EXISTS idx_ceo_surveys_created_by ON ceo_surveys(created_by);
CREATE INDEX IF NOT EXISTS idx_ceo_surveys_month ON ceo_surveys(month);

-- survey_results: one submission per employee per survey
CREATE TABLE IF NOT EXISTS survey_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  survey_id UUID NOT NULL REFERENCES ceo_surveys(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  responses JSONB NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(survey_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_survey_results_survey_id ON survey_results(survey_id);
CREATE INDEX IF NOT EXISTS idx_survey_results_employee_id ON survey_results(employee_id);
