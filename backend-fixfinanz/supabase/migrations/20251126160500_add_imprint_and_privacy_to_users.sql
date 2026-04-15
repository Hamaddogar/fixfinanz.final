-- Migration: add imprint_url and privacy_policy_url columns to public.users
-- Purpose: persist Imprint (Impressum) and Privacy Policy (Datenschutz) URLs for all advisors

BEGIN;

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS imprint_url TEXT,
  ADD COLUMN IF NOT EXISTS privacy_policy_url TEXT;

COMMENT ON COLUMN public.users.imprint_url IS 'Imprint (Impressum) URL for the financial advisor or business';
COMMENT ON COLUMN public.users.privacy_policy_url IS 'Privacy policy (Datenschutz) URL for the financial advisor or business';

COMMIT;
