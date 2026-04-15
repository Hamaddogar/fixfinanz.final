-- 2025-12-24: Create marketing_package_logs table for Meta lead → pipeline transfer history

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.marketing_package_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meta_campaign_id uuid REFERENCES public.meta_campaigns (id) ON DELETE SET NULL,
  meta_lead_id text NOT NULL,
  lead_user_id uuid REFERENCES public.users (id) ON DELETE SET NULL,
  status text NOT NULL,
  error_message text,
  raw_payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_marketing_package_logs_campaign_lead_created_at
  ON public.marketing_package_logs (meta_campaign_id, meta_lead_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_marketing_package_logs_lead_created_at
  ON public.marketing_package_logs (meta_lead_id, created_at DESC);
