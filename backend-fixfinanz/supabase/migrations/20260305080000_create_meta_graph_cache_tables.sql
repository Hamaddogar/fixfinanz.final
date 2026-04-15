-- Cache Meta Graph payloads so UI can still show Meta campaign/account data
-- when live Meta API requests fail (e.g. token expired or temporary outage).

CREATE TABLE IF NOT EXISTS public.meta_ad_account_cache (
  account_id TEXT PRIMARY KEY,
  account_payload JSONB,
  campaigns_payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.meta_campaign_cache (
  campaign_id TEXT PRIMARY KEY,
  account_id TEXT,
  campaign_payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_meta_campaign_cache_account_id
  ON public.meta_campaign_cache(account_id);

CREATE INDEX IF NOT EXISTS idx_meta_ad_account_cache_updated_at
  ON public.meta_ad_account_cache(updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_meta_campaign_cache_updated_at
  ON public.meta_campaign_cache(updated_at DESC);
