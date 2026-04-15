BEGIN;

-- Add enum for professional groups used in user onboarding.
DO $$ BEGIN
  CREATE TYPE public.professional_group AS ENUM (
    'ceo_company_owner',
    'employee_full_part_time',
    'civil_servant',
    'union_salaried',
    'self_employed_solo'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Store the professional group on the customer profile.
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS professional_group public.professional_group;

-- Backfill CEOs: CEOs must not see the onboarding prompt; assign automatically.
UPDATE public.customers c
SET professional_group = 'ceo_company_owner'
WHERE professional_group IS NULL
  AND EXISTS (
    SELECT 1
    FROM public.users u
    WHERE u.id = c.user_id
      AND u.role = 'ceo'
  );

COMMIT;
