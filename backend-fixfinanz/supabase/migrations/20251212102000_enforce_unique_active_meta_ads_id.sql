-- Enforce that only ONE ACTIVE internal campaign can exist per Meta ads_id.
-- This prevents duplicate lead routing/counting while still allowing historical/inactive
-- duplicates to remain for auditing.

ALTER TABLE public.meta_campaigns
  DROP CONSTRAINT IF EXISTS meta_campaigns_ads_id_unique;

DROP INDEX IF EXISTS public.meta_campaigns_ads_id_unique_active;

CREATE UNIQUE INDEX meta_campaigns_ads_id_unique_active
  ON public.meta_campaigns (ads_id)
  WHERE status = 'active' AND ads_id IS NOT NULL AND ads_id <> '';
