-- Ensure appointments table has all columns for tracking Google Calendar sync status
-- This allows better visibility into whether appointments were successfully synced to Google Calendar

BEGIN;

-- Add sync status tracking columns if they don't exist
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS google_sync_status text DEFAULT 'pending' 
    CHECK (google_sync_status IN ('pending', 'synced', 'failed', 'not_connected'));

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS google_sync_error_message text NULL;

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS google_synced_at timestamptz NULL;

-- Create index for finding failed syncs (useful for retry logic later)
CREATE INDEX IF NOT EXISTS appointments_google_sync_status_idx 
  ON public.appointments(google_sync_status) 
  WHERE google_sync_status IN ('pending', 'failed');

-- Create index for finding recently synced appointments
CREATE INDEX IF NOT EXISTS appointments_google_synced_at_idx 
  ON public.appointments(google_synced_at) 
  WHERE google_synced_at IS NOT NULL;

COMMIT;
