-- Add daily_budget to demo_campaigns (budget-based ad spend)
ALTER TABLE public.demo_campaigns
ADD COLUMN IF NOT EXISTS daily_budget DECIMAL(10, 2) DEFAULT 0;
