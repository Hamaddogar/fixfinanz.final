-- Add place_id to google_business_location_links so it can be stored at link
-- time and read directly during review scraping (no extra API round-trip).
ALTER TABLE public.google_business_location_links
  ADD COLUMN IF NOT EXISTS place_id TEXT NULL;
