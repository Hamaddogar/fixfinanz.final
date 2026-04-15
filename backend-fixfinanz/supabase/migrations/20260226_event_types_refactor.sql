-- Refactor Meetings -> Event Types
-- - Rename public.meetings to public.event_types
-- - Add duration + default flag
-- - Extend allowed sources to include Phone
-- - Add appointment columns (duration + location fields) if missing so appointments can be created manually

BEGIN;

-- 1) Rename table (keep meeting_id column in appointments for now)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'meetings'
  ) THEN
    ALTER TABLE public.meetings RENAME TO event_types;
  END IF;
END $$;

-- 2) Rename indexes if they exist (best-effort)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'meetings_user_id_idx') THEN
    ALTER INDEX public.meetings_user_id_idx RENAME TO event_types_user_id_idx;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'meetings_deleted_at_idx') THEN
    ALTER INDEX public.meetings_deleted_at_idx RENAME TO event_types_deleted_at_idx;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'meetings_source_idx') THEN
    ALTER INDEX public.meetings_source_idx RENAME TO event_types_source_idx;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_meetings_is_deleted') THEN
    ALTER INDEX public.idx_meetings_is_deleted RENAME TO idx_event_types_is_deleted;
  END IF;
END $$;

-- 3) Add new columns on event_types
ALTER TABLE public.event_types
  ADD COLUMN IF NOT EXISTS duration_minutes integer NOT NULL DEFAULT 30;

ALTER TABLE public.event_types
  ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false;

-- 4) Update constraints to include Phone
-- Some environments may have legacy constraint names (e.g. "meetings_source_check"). Drop them too.
ALTER TABLE public.event_types DROP CONSTRAINT IF EXISTS meetings_source_check;
ALTER TABLE public.event_types DROP CONSTRAINT IF EXISTS valid_source;
ALTER TABLE public.event_types
  ADD CONSTRAINT valid_source
  CHECK (source IN ('Phone', 'Zoom', 'Google Meet', 'Microsoft Teams', 'Office Location'));

ALTER TABLE public.event_types DROP CONSTRAINT IF EXISTS virtual_meeting_link;
ALTER TABLE public.event_types DROP CONSTRAINT IF EXISTS event_type_location_check;
ALTER TABLE public.event_types
  ADD CONSTRAINT event_type_location_check
  CHECK (
    (source = 'Phone' AND link IS NULL AND address1 IS NULL)
    OR
    (source IN ('Zoom', 'Google Meet', 'Microsoft Teams') AND link IS NOT NULL AND address1 IS NULL)
    OR
    (source = 'Office Location' AND link IS NULL AND address1 IS NOT NULL)
  );

-- 5) Only one default event type per user (ignore deleted)
CREATE UNIQUE INDEX IF NOT EXISTS event_types_one_default_per_user_idx
  ON public.event_types(user_id)
  WHERE is_default = true AND is_deleted = false;

-- 6) Appointment columns for manual event creation (safe adds)
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS appointment_duration integer;

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS source text;

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS link text;

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS address1 text;

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS address2 text;

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS city text;

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS state text;

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS zip text;

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS country text;

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS latitude double precision;

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS longitude double precision;

COMMIT;
