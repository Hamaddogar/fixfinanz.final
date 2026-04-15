-- Add type column to meta_campaigns for distinguishing lead types (normal vs CEO)
ALTER TABLE public.meta_campaigns
ADD COLUMN IF NOT EXISTS type VARCHAR(20) DEFAULT 'normal';

-- Backfill existing rows with the default type if NULL
UPDATE public.meta_campaigns
SET type = 'normal'
WHERE type IS NULL;

-- Index for faster filtering by type
CREATE INDEX IF NOT EXISTS idx_meta_campaigns_type
  ON public.meta_campaigns(type);