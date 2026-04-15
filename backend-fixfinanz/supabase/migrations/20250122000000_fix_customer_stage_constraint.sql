-- Fix customer_stage table to properly track lead pipeline assignment
-- Drop the old unique constraint that allowed multiple stages per customer
ALTER TABLE public.customer_stage DROP CONSTRAINT IF EXISTS customer_stage_customer_id_stage_id_key;

-- Add proper unique constraint - one customer can only be in one stage at a time
-- This will also create an index automatically
ALTER TABLE public.customer_stage 
    ADD CONSTRAINT customer_stage_customer_id_unique UNIQUE(customer_id);

-- Comment explaining the fix
COMMENT ON CONSTRAINT customer_stage_customer_id_unique ON public.customer_stage IS 
    'Ensures a customer can only be in one stage at a time. This fixes the lead counting and transfer issue.';
