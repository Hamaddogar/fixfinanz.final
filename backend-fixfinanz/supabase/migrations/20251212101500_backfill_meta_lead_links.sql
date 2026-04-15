-- Backfill new Meta lead link/event tables from existing customer records.
-- This prevents all campaigns from showing 0 leads immediately after deploying
-- meta_campaign_leads/meta_lead_submissions.
--
-- IMPORTANT: Supports customers.additional_data being either JSONB or TEXT/VARCHAR.

-- Safe parse helpers (idempotent)
CREATE OR REPLACE FUNCTION public.try_parse_jsonb(p_text text)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  RETURN p_text::jsonb;
EXCEPTION WHEN others THEN
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.try_parse_timestamptz(p_text text)
RETURNS timestamptz
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  RETURN p_text::timestamptz;
EXCEPTION WHEN others THEN
  RETURN NULL;
END;
$$;

DO $$
DECLARE
  col_type text;
  ad_expr text;
  q text;
BEGIN
  SELECT c.data_type
  INTO col_type
  FROM information_schema.columns c
  WHERE c.table_schema = 'public'
    AND c.table_name = 'customers'
    AND c.column_name = 'additional_data';

  -- Choose the right expression to read additional_data as jsonb.
  IF col_type = 'jsonb' THEN
    ad_expr := 'c.additional_data';
  ELSE
    ad_expr := 'public.try_parse_jsonb(c.additional_data)';
  END IF;

  -- 1) Backfill campaign ↔ lead links from customers.additional_data.meta_campaign_id
  q := format($SQL$
    WITH src AS (
      SELECT
        (%1$s->>'meta_campaign_id')::uuid AS meta_campaign_id,
        c.user_id AS lead_user_id,
        MIN(c.created_at) AS first_seen_at,
        MAX(c.updated_at) AS last_seen_at
      FROM public.customers c
      WHERE %1$s IS NOT NULL
        AND %1$s ? 'meta_campaign_id'
        AND (%1$s->>'meta_campaign_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      GROUP BY 1, 2
    )
    INSERT INTO public.meta_campaign_leads (meta_campaign_id, lead_user_id, first_seen_at, last_seen_at)
    SELECT meta_campaign_id, lead_user_id, first_seen_at, last_seen_at
    FROM src
    ON CONFLICT (meta_campaign_id, lead_user_id)
    DO UPDATE SET
      last_seen_at = GREATEST(public.meta_campaign_leads.last_seen_at, EXCLUDED.last_seen_at);
  $SQL$, ad_expr);
  EXECUTE q;

  -- 2) Backfill one submission row per Meta lead id (leadgen_id) from customers.additional_data.lead_id
  q := format($SQL$
    WITH submissions AS (
      SELECT
        NULLIF(%1$s->>'lead_id', '') AS meta_lead_id,
        NULLIF(%1$s->>'form_id', '') AS form_id,
        NULLIF(%1$s->>'ad_id', '') AS ad_id,
        NULLIF(%1$s->>'adset_id', '') AS adset_id,
        public.try_parse_timestamptz(NULLIF(%1$s->>'created_time', '')) AS created_time,
        (%1$s->>'meta_campaign_id')::uuid AS meta_campaign_id,
        c.user_id AS lead_user_id,
        %1$s AS payload,
        c.created_at AS first_seen_at,
        c.updated_at AS last_seen_at
      FROM public.customers c
      WHERE %1$s IS NOT NULL
        AND %1$s ? 'lead_id'
        AND NULLIF(%1$s->>'lead_id', '') IS NOT NULL
        AND %1$s ? 'meta_campaign_id'
        AND (%1$s->>'meta_campaign_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    )
    INSERT INTO public.meta_lead_submissions (
      meta_lead_id,
      form_id,
      ad_id,
      adset_id,
      created_time,
      payload,
      meta_campaign_id,
      lead_user_id,
      first_seen_at,
      last_seen_at
    )
    SELECT
      s.meta_lead_id,
      s.form_id,
      s.ad_id,
      s.adset_id,
      s.created_time,
      s.payload,
      s.meta_campaign_id,
      s.lead_user_id,
      s.first_seen_at,
      s.last_seen_at
    FROM submissions s
    ON CONFLICT (meta_lead_id)
    DO UPDATE SET
      last_seen_at = GREATEST(public.meta_lead_submissions.last_seen_at, EXCLUDED.last_seen_at),
      lead_user_id = COALESCE(public.meta_lead_submissions.lead_user_id, EXCLUDED.lead_user_id),
      meta_campaign_id = COALESCE(public.meta_lead_submissions.meta_campaign_id, EXCLUDED.meta_campaign_id);
  $SQL$, ad_expr);
  EXECUTE q;
END $$;
