-- Fix appointments foreign key relationships
-- Issue: appointments has incorrect FK constraints to auth.users instead of public.users
-- This breaks PostgREST relationship detection
-- Solution: Drop auth.users constraints and ensure public.users constraints exist

BEGIN;

-- Drop the incorrect foreign keys that reference auth.users
ALTER TABLE public.appointments
    DROP CONSTRAINT IF EXISTS appointments_customer_id_fkey CASCADE;

ALTER TABLE public.appointments
    DROP CONSTRAINT IF EXISTS appointments_created_by_fkey CASCADE;

-- Re-create the customer_id foreign key pointing to public.users
ALTER TABLE public.appointments
    ADD CONSTRAINT appointments_customer_id_fkey 
    FOREIGN KEY (customer_id) 
    REFERENCES public.users(id) 
    ON DELETE CASCADE;

-- The created_by constraint already exists as appointments_created_by_fkey1
-- pointing to public.users(id), so we don't need to recreate it.
-- If needed, we can verify it exists:
-- ALTER TABLE public.appointments
--     ADD CONSTRAINT appointments_created_by_fkey 
--     FOREIGN KEY (created_by) 
--     REFERENCES public.users(id) 
--     ON DELETE CASCADE;

COMMIT;
