BEGIN;

ALTER TABLE public.event_types
  ADD COLUMN IF NOT EXISTS description text;

ALTER TABLE public.event_types
  ADD COLUMN IF NOT EXISTS pipeline_id text;

ALTER TABLE public.event_types
  ADD COLUMN IF NOT EXISTS stage_id text;

CREATE INDEX IF NOT EXISTS event_types_pipeline_id_idx
  ON public.event_types(pipeline_id);

CREATE INDEX IF NOT EXISTS event_types_stage_id_idx
  ON public.event_types(stage_id);

COMMIT;
