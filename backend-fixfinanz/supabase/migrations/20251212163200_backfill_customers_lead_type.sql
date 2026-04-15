-- Backfill customers.lead_type so CEO Leads filtering is reliable.
--
-- Rules:
-- 1) Normalize existing lead_type values to 'ceo' or 'normal'
-- 2) If lead_type is NULL, infer from customers.additional_data.meta_campaign_type (or meta_campaign.type)
-- 3) Default any remaining NULL to 'normal'
-- 4) Set DB default to 'normal'
-- 5) Add a CHECK constraint to prevent future invalid values

-- 1) Normalize existing values (case-insensitive)
UPDATE public.customers
SET lead_type = CASE
  WHEN lead_type IS NULL THEN NULL
  WHEN lower(trim(lead_type)) = 'ceo' THEN 'ceo'
  WHEN lower(trim(lead_type)) IN ('normal', 'default', 'standard') THEN 'normal'
  ELSE 'normal'
END;

-- Helper: safely parse JSON from a text/varchar column.
-- Some environments store customers.additional_data as TEXT/VARCHAR (not JSONB).
-- This function returns NULL instead of error when the payload isn't valid JSON.
CREATE OR REPLACE FUNCTION public.try_parse_jsonb(input_text text)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  IF input_text IS NULL OR btrim(input_text) = '' THEN
    RETURN NULL;
  END IF;

  RETURN input_text::jsonb;
EXCEPTION
  WHEN others THEN
    RETURN NULL;
END;
$$;

-- 2) Infer missing values from additional_data
UPDATE public.customers
SET lead_type = 'ceo'
WHERE lead_type IS NULL
  AND (
    lower(coalesce((public.try_parse_jsonb(additional_data::text)->>'meta_campaign_type'), '')) = 'ceo'
    OR lower(coalesce((public.try_parse_jsonb(additional_data::text)->'meta_campaign'->>'type'), '')) = 'ceo'
  );

-- 3) Default anything still NULL to 'normal'
UPDATE public.customers
SET lead_type = 'normal'
WHERE lead_type IS NULL;

-- 4) Ensure new rows default to normal
ALTER TABLE public.customers
  ALTER COLUMN lead_type SET DEFAULT 'normal';

-- 5) Prevent invalid values going forward
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'customers_lead_type_check'
  ) THEN
    ALTER TABLE public.customers
      ADD CONSTRAINT customers_lead_type_check
      CHECK (lead_type IN ('normal', 'ceo')) NOT VALID;
  END IF;
END $$;

ALTER TABLE public.customers
  VALIDATE CONSTRAINT customers_lead_type_check;
