-- Ensure system default event type exists for all existing advisors/admins
-- System default (immutable): 30 Minuten Telefontermin (30 min, Phone)
-- Note: event_types.user_id usually references auth.users, so we only backfill for users that exist in auth.users.

BEGIN;

CREATE OR REPLACE FUNCTION public.backfill_system_default_event_types()
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  usr RECORD;
  default_id uuid;
BEGIN
  FOR usr IN
    SELECT pu.id
    FROM public.users pu
    JOIN auth.users au ON au.id = pu.id
    WHERE pu.role IN (
      'admin',
      'financial-advisor',
      'premium-financial-advisor',
      'free-financial-advisor',
      'agency-financial-advisor'
    )
  LOOP
    -- Pick an existing default if present
    SELECT id INTO default_id
    FROM public.event_types
    WHERE user_id = usr.id
      AND is_deleted = false
      AND is_default = true
    LIMIT 1;

    -- Ensure there is at most one default
    UPDATE public.event_types
    SET is_default = false,
        updated_at = NOW()
    WHERE user_id = usr.id
      AND is_deleted = false
      AND is_default = true
      AND (default_id IS NULL OR id <> default_id);

    IF default_id IS NOT NULL THEN
      -- Repair the default row to system values (immutable)
      UPDATE public.event_types
      SET title = '30 Minuten Telefontermin',
          duration_minutes = 30,
          source = 'Phone',
          link = NULL,
          address1 = NULL,
          address2 = NULL,
          city = NULL,
          state = NULL,
          zip = NULL,
          country = NULL,
          latitude = NULL,
          longitude = NULL,
          updated_at = NOW()
      WHERE id = default_id
        AND user_id = usr.id
        AND is_deleted = false;
    ELSE
      -- Insert the system default
      INSERT INTO public.event_types (
        user_id,
        title,
        duration_minutes,
        source,
        link,
        is_default,
        is_deleted,
        created_at,
        updated_at
      ) VALUES (
        usr.id,
        '30 Minuten Telefontermin',
        30,
        'Phone',
        NULL,
        true,
        false,
        NOW(),
        NOW()
      )
      RETURNING id INTO default_id;
    END IF;
  END LOOP;
END;
$$;

-- Run once during migration
SELECT public.backfill_system_default_event_types();

COMMIT;
