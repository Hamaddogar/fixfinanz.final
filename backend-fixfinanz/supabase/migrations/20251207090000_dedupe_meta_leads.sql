-- De-duplicate lead users by phone/email and normalize pipeline stage references
-- This migration matches the proven local cleanup script you ran:
--   1) Detect duplicated lead users (role = 'user', signup = false) by normalized
--      phone/email.
--   2) Build a mapping duplicate user_id -> canonical user_id.
--   3) For each canonical user, consolidate customer_stage rows so that each
--      real lead has at most one stage row, without violating unique constraints.

BEGIN;

-- 1) Build mapping duplicate lead user_ids -> canonical user_id
CREATE TEMP TABLE lead_dedup_map AS
WITH lead_users AS (
  SELECT
    id,
    role,
    signup,
    lower(coalesce(lead_email, email)) AS email_key,
    regexp_replace(coalesce(lead_phone, phone, ''), '\\D', '', 'g') AS phone_key,
    created_at
  FROM users
  WHERE role = 'user'
    AND (signup = FALSE OR signup IS NULL)
),
dedupe_groups AS (
  SELECT
    id,
    coalesce(NULLIF(phone_key, ''), NULLIF(email_key, '')) AS dedupe_key,
    created_at,
    ROW_NUMBER() OVER (
      PARTITION BY coalesce(NULLIF(phone_key, ''), NULLIF(email_key, ''))
      ORDER BY created_at
    ) AS rn,
    (
      MIN(id::text) OVER (
        PARTITION BY coalesce(NULLIF(phone_key, ''), NULLIF(email_key, ''))
      )
    )::uuid AS canonical_id
  FROM lead_users
)
SELECT
  id AS duplicate_id,
  canonical_id
FROM dedupe_groups
WHERE dedupe_key IS NOT NULL
  AND rn > 1;

-- 2) Canonical users that ALREADY have a customer_stage row
CREATE TEMP TABLE canonical_with_stage AS
SELECT DISTINCT m.canonical_id
FROM lead_dedup_map m
JOIN customer_stage cs ON cs.customer_id = m.canonical_id;

-- 3) If canonical already has stage: delete all rows for duplicate users only
DELETE FROM customer_stage cs
USING lead_dedup_map m
JOIN canonical_with_stage c ON c.canonical_id = m.canonical_id
WHERE cs.customer_id = m.duplicate_id;

-- 4) For canonical users WITHOUT a stage row,
--    collect all customer_stage rows belonging to their duplicates
CREATE TEMP TABLE dup_stages_to_merge AS
SELECT
  cs.id          AS cs_id,
  cs.customer_id AS duplicate_id,
  cs.stage_id,
  m.canonical_id
FROM customer_stage cs
JOIN lead_dedup_map m
  ON cs.customer_id = m.duplicate_id
LEFT JOIN canonical_with_stage c
  ON c.canonical_id = m.canonical_id
WHERE c.canonical_id IS NULL;  -- canonical has no row yet

-- 5) For each canonical_id, choose exactly ONE customer_stage row to keep
CREATE TEMP TABLE dup_stages_keep AS
SELECT
  ds.canonical_id,
  MIN(ds.cs_id::text) AS keep_cs_id_text
FROM dup_stages_to_merge ds
GROUP BY ds.canonical_id;

-- 6) Delete ALL other customer_stage rows for those duplicate users
DELETE FROM customer_stage cs
USING dup_stages_to_merge ds
LEFT JOIN dup_stages_keep k
  ON ds.canonical_id = k.canonical_id
WHERE cs.id = ds.cs_id
  AND (
        k.keep_cs_id_text IS NULL
        OR cs.id <> (k.keep_cs_id_text)::uuid
      );

-- 7) Update the remaining 'winner' rows so they point to the canonical user_id
UPDATE customer_stage cs
SET customer_id = k.canonical_id
FROM dup_stages_keep k
WHERE cs.id = (k.keep_cs_id_text)::uuid;

COMMIT;
