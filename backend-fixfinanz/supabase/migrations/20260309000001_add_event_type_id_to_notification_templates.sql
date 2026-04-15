-- Add event_type_id column to notification_templates so each event type
-- can have its own set of notification templates (confirmation, update, reminder, cancellation).
-- This mirrors the existing pipeline_id approach.

ALTER TABLE public.notification_templates
  ADD COLUMN IF NOT EXISTS event_type_id UUID REFERENCES public.event_types(id) ON DELETE CASCADE;

-- Create an index for efficient lookups by event_type_id
CREATE INDEX IF NOT EXISTS notification_templates_event_type_id_idx
  ON public.notification_templates(event_type_id)
  WHERE event_type_id IS NOT NULL;
