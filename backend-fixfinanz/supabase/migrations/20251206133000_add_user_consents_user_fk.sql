BEGIN;

-- Add a proper foreign key from user_consents.user_id to public.users.id
-- so Supabase/PostgREST can infer the relationship used in
-- `select('*, legal_documents(*), users(first_name,last_name)')`.

DO $$
BEGIN
  -- Only create the constraint if it does not already exist
  IF NOT EXISTS (
    SELECT 1
    FROM   pg_constraint c
    JOIN   pg_class t ON c.conrelid = t.oid
    JOIN   pg_namespace n ON t.relnamespace = n.oid
    WHERE  c.conname = 'user_consents_user_id_fkey'
    AND    n.nspname = 'public'
  ) THEN
    ALTER TABLE public.user_consents
      ADD CONSTRAINT user_consents_user_id_fkey
      FOREIGN KEY (user_id)
      REFERENCES public.users(id)
      ON DELETE CASCADE;
  END IF;
END
$$;

COMMIT;
