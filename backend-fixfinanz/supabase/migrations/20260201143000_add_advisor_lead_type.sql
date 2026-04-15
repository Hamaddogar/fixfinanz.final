-- Extend customers.lead_type to support advisor recruitment leads.
--
-- Rules:
-- 1) Normalize existing lead_type values to 'ceo', 'advisor' or 'normal'
-- 2) If lead_type is NULL, infer from customers.additional_data.meta_campaign_type (or meta_campaign.type)
-- 3) Default any remaining NULL to 'normal'
-- 4) Update CHECK constraint to allow ('normal', 'ceo', 'advisor')

-- 1) Normalize existing values (case-insensitive)
UPDATE public.customers
SET lead_type = CASE
  WHEN lead_type IS NULL THEN NULL
  WHEN lower(trim(lead_type)) = 'ceo' THEN 'ceo'
  WHEN lower(trim(lead_type)) = 'advisor' THEN 'advisor'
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

UPDATE public.customers
SET lead_type = 'advisor'
WHERE lead_type IS NULL
  AND (
    lower(coalesce((public.try_parse_jsonb(additional_data::text)->>'meta_campaign_type'), '')) = 'advisor'
    OR lower(coalesce((public.try_parse_jsonb(additional_data::text)->'meta_campaign'->>'type'), '')) = 'advisor'
  );

-- 3) Default anything still NULL to 'normal'
UPDATE public.customers
SET lead_type = 'normal'
WHERE lead_type IS NULL;

-- 4) Prevent invalid values going forward
ALTER TABLE public.customers
  DROP CONSTRAINT IF EXISTS customers_lead_type_check;

ALTER TABLE public.customers
  ADD CONSTRAINT customers_lead_type_check
  CHECK (lead_type IN ('normal', 'ceo', 'advisor')) NOT VALID;

ALTER TABLE public.customers
  VALIDATE CONSTRAINT customers_lead_type_check;
