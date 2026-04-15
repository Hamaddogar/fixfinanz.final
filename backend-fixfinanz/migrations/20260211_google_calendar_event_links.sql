BEGIN;

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS google_calendar_event_id text NULL;

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS google_calendar_event_link text NULL;

COMMIT;
