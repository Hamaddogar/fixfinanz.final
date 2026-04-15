BEGIN;

-- Ensure uuid generation is available
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1) Store per-user OAuth connection (refresh token encrypted in app layer)
CREATE TABLE IF NOT EXISTS public.google_oauth_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'google',
  scopes text[] NOT NULL DEFAULT '{}',
  refresh_token_enc text NOT NULL,
  google_email text NULL,
  google_sub text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, provider)
);

-- 2) Linked Google Business Profile office/location per FixFinanz user
CREATE TABLE IF NOT EXISTS public.google_business_location_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  account_name text NOT NULL,
  location_name text NOT NULL,
  title text NULL,
  phone text NULL,
  address_json jsonb NULL,
  opening_hours_json jsonb NULL,
  verification_state text NULL,
  user_role text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);

-- 3) Google reviews (kept separate from FixFinanz user-submitted ratings table)
CREATE TABLE IF NOT EXISTS public.google_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  advisor_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  google_review_id text NOT NULL,
  location_name text NOT NULL,
  stars int NOT NULL,
  comment text NULL,
  author_name text NULL,
  author_photo_url text NULL,
  review_date timestamptz NULL,
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (google_review_id)
);

-- 4) Calendar settings additions for per-user OAuth calendar connection
ALTER TABLE public.calendar_settings
  ADD COLUMN IF NOT EXISTS google_calendar_connected boolean NOT NULL DEFAULT false;

ALTER TABLE public.calendar_settings
  ADD COLUMN IF NOT EXISTS google_calendar_selected_id text NULL;

ALTER TABLE public.calendar_settings
  ADD COLUMN IF NOT EXISTS timezone text NULL;

ALTER TABLE public.calendar_settings
  ADD COLUMN IF NOT EXISTS buffer_minutes int NOT NULL DEFAULT 0;

COMMIT;
