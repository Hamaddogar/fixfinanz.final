-- Add step_type column to funnel_steps for questions/landing/contact/end identification
ALTER TABLE "funnel_steps"
  ADD COLUMN IF NOT EXISTS "step_type" varchar;

-- Add skip_logic column to funnel_components for multiple choice jump rules
ALTER TABLE "funnel_components"
  ADD COLUMN IF NOT EXISTS "skip_logic" jsonb;

