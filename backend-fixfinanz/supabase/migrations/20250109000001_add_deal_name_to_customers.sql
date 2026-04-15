-- Add deal_name column to customers table
ALTER TABLE public.customers 
ADD COLUMN IF NOT EXISTS deal_name TEXT;

-- Add comment for documentation
COMMENT ON COLUMN public.customers.deal_name IS 'Name or title of the deal associated with this customer'; 