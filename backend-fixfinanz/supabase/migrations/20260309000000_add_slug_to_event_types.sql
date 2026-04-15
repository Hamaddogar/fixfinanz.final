-- Add slug column to event_types and backfill existing rows
-- Slugs are human-readable URL segments: lowercase, german umlauts expanded,
-- non-alphanumeric chars removed, spaces → dashes, duplicates per user get -2, -3, …

BEGIN;

-- 1. Add the column (nullable so existing rows don't immediately error)
ALTER TABLE public.event_types
  ADD COLUMN IF NOT EXISTS slug text;

-- 2. Helper function: convert a title to a base slug (mirrors the TS generateSlug())
CREATE OR REPLACE FUNCTION public.event_type_slugify(title text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT regexp_replace(
    regexp_replace(
      trim(
        regexp_replace(
          replace(
            replace(
              replace(
                replace(
                  lower(title),
                  'ä', 'ae'),
                'ö', 'oe'),
              'ü', 'ue'),
            'ß', 'ss'),
          '[^a-z0-9\s]', '', 'g')
      ),
      '\s+', '-', 'g'),
    '-+', '-', 'g')
$$;

-- 3. Backfill slugs, ensuring uniqueness per (user_id, slug) among non-deleted rows.
--    Rows with the same base slug for the same user get -2, -3, … (ordered by created_at).
DO $$
DECLARE
  rec RECORD;
  base_slug text;
  candidate text;
  counter int;
BEGIN
  FOR rec IN
    SELECT id, user_id, title, created_at
    FROM public.event_types
    WHERE slug IS NULL
      AND is_deleted = false
    ORDER BY user_id, created_at
  LOOP
    base_slug := public.event_type_slugify(rec.title);
    -- Fallback to id-based slug if title produced empty string
    IF base_slug = '' OR base_slug IS NULL THEN
      base_slug := rec.id::text;
    END IF;

    candidate := base_slug;
    counter   := 1;

    -- Find a slug not yet used for this user among active rows
    WHILE EXISTS (
      SELECT 1 FROM public.event_types
      WHERE user_id  = rec.user_id
        AND slug     = candidate
        AND is_deleted = false
        AND id      <> rec.id
    ) LOOP
      counter   := counter + 1;
      candidate := base_slug || '-' || counter;
    END LOOP;

    UPDATE public.event_types
    SET    slug = candidate
    WHERE  id = rec.id;
  END LOOP;
END $$;

-- 4. Also backfill soft-deleted rows (simpler – uniqueness doesn't matter there)
UPDATE public.event_types
SET    slug = public.event_type_slugify(title)
WHERE  slug IS NULL
  AND  is_deleted = true;

-- 5. Unique index: each advisor may only have one active event type per slug
CREATE UNIQUE INDEX IF NOT EXISTS event_types_user_slug_unique_idx
  ON public.event_types(user_id, slug)
  WHERE is_deleted = false;

COMMIT;
