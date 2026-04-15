-- Create Meta lead ingestion tables to avoid duplicating the same lead across internal campaigns.
-- 1) meta_lead_submissions: one row per Meta leadgen_id (submission/event history + idempotency)
-- 2) meta_campaign_leads: many-to-many link between internal meta_campaigns and canonical lead users

CREATE TABLE IF NOT EXISTS public.meta_lead_submissions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  meta_lead_id TEXT NOT NULL,

  platform TEXT,
  account_id TEXT,
  meta_campaign_ads_id TEXT,
  form_id TEXT,
  ad_id TEXT,
  adset_id TEXT,
  created_time TIMESTAMPTZ,

  payload JSONB,

  meta_campaign_id UUID REFERENCES public.meta_campaigns(id) ON DELETE SET NULL,
  lead_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,

  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_meta_lead_submissions_meta_lead_id
  ON public.meta_lead_submissions(meta_lead_id);

CREATE INDEX IF NOT EXISTS idx_meta_lead_submissions_campaign
  ON public.meta_lead_submissions(meta_campaign_id);

CREATE INDEX IF NOT EXISTS idx_meta_lead_submissions_lead_user
  ON public.meta_lead_submissions(lead_user_id);

CREATE TABLE IF NOT EXISTS public.meta_campaign_leads (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  meta_campaign_id UUID NOT NULL REFERENCES public.meta_campaigns(id) ON DELETE CASCADE,
  lead_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_meta_campaign_leads_unique
  ON public.meta_campaign_leads(meta_campaign_id, lead_user_id);

CREATE INDEX IF NOT EXISTS idx_meta_campaign_leads_campaign
  ON public.meta_campaign_leads(meta_campaign_id);

CREATE INDEX IF NOT EXISTS idx_meta_campaign_leads_lead
  ON public.meta_campaign_leads(lead_user_id);
