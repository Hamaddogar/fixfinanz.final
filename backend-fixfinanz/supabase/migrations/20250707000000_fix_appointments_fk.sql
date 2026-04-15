-- Fix appointments foreign key constraints to allow user deletion
-- The issue: appointments has a constraint to users table that blocks deletion

-- Step 1: Drop existing constraints
DO $$ 
BEGIN
    -- Drop the fkey1 constraint if it exists
    IF EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints 
        WHERE constraint_name = 'appointments_customer_id_fkey1' 
        AND table_name = 'appointments'
    ) THEN
        ALTER TABLE appointments DROP CONSTRAINT appointments_customer_id_fkey1;
    END IF;

    -- Drop the original customer_id constraint if it exists
    IF EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints 
        WHERE constraint_name = 'appointments_customer_id_fkey' 
        AND table_name = 'appointments'
    ) THEN
        ALTER TABLE appointments DROP CONSTRAINT appointments_customer_id_fkey;
    END IF;

    -- Drop created_by constraint if needed
    IF EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints 
        WHERE constraint_name = 'appointments_created_by_fkey' 
        AND table_name = 'appointments'
    ) THEN
        ALTER TABLE appointments DROP CONSTRAINT appointments_created_by_fkey;
    END IF;
END $$;

-- Step 2: Clean up orphaned appointments (where customer_id doesn't exist in auth.users)
DELETE FROM appointments 
WHERE customer_id IS NOT NULL 
  AND customer_id NOT IN (SELECT id FROM auth.users);

-- Clean up orphaned appointments (where created_by doesn't exist in auth.users)
DELETE FROM appointments 
WHERE created_by IS NOT NULL 
  AND created_by NOT IN (SELECT id FROM auth.users);

-- Step 3: Re-create the constraints with CASCADE DELETE
-- This allows appointments to be automatically deleted when the user is deleted
ALTER TABLE appointments 
    ADD CONSTRAINT appointments_customer_id_fkey 
    FOREIGN KEY (customer_id) 
    REFERENCES auth.users(id) 
    ON DELETE CASCADE;

ALTER TABLE appointments 
    ADD CONSTRAINT appointments_created_by_fkey 
    FOREIGN KEY (created_by) 
    REFERENCES auth.users(id) 
    ON DELETE CASCADE;

-- Add comment explaining the fix
COMMENT ON CONSTRAINT appointments_customer_id_fkey ON appointments IS 
    'Foreign key to auth.users with CASCADE delete - appointments are deleted when user is deleted';

COMMENT ON CONSTRAINT appointments_created_by_fkey ON appointments IS 
    'Foreign key to auth.users with CASCADE delete - appointments are deleted when user is deleted';
