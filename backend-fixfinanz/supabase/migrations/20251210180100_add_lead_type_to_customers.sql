-- Add lead_type column to customers to distinguish normal vs CEO leads
ALTER TABLE public.customers
ADD COLUMN IF NOT EXISTS lead_type VARCHAR(20);

-- Optional index to support filtering by lead_type
CREATE INDEX IF NOT EXISTS idx_customers_lead_type
  ON public.customers(lead_type);