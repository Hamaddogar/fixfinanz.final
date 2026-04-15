BEGIN;

-- =====================================================================
-- Unified categories migration
-- Goal:
-- - Replace ALL existing rows in public.categories with exactly 6 rows
-- - Remap advisors.service_category_id to new public.categories rows
-- - Remap contracts to use public.categories (contracts.category_id)
-- - Drop sub_categories table
-- - Drop contract_categories table
--
-- IMPORTANT SAFETY:
-- - This migration will ABORT (raise exception) if it encounters any
--   legacy category name that is not present in the mapping.
-- - It will also ABORT if any advisor/contract would end up without a
--   valid non-null category reference.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Step 1) Snapshot existing categories (DO NOT delete yet)
-- We must remap foreign keys (advisors/sub_categories/etc.) BEFORE deleting.
-- ---------------------------------------------------------------------
CREATE TEMP TABLE _old_categories AS
SELECT id, name
FROM public.categories;

-- Make categories globally usable (standardized list) by allowing NULL user_id
-- (Older schema required user_id NOT NULL.)
ALTER TABLE public.categories
  ALTER COLUMN user_id DROP NOT NULL;

-- Ensure categories has a stable ordering column
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS sort_order integer;

-- ---------------------------------------------------------------------
-- Step 2) Insert the 6 new categories in the exact required order
-- ---------------------------------------------------------------------
INSERT INTO public.categories (name, image, description, sort_order, created_at, updated_at)
VALUES
  ('Einkommen & Existenz', NULL, NULL, 1, NOW(), NOW()),
  ('Gesundheit & Vorsorge', NULL, NULL, 2, NOW(), NOW()),
  ('Ruhestand & Vermögen', NULL, NULL, 3, NOW(), NOW()),
  ('Immobilien & Finanzierung', NULL, NULL, 4, NOW(), NOW()),
  ('Unternehmen & Mitarbeiter', NULL, NULL, 5, NOW(), NOW()),
  ('Alltag & Fixkosten', NULL, NULL, 6, NOW(), NOW());

-- NOTE: do not set sort_order NOT NULL yet because legacy categories (still present)
-- would have NULL sort_order and would cause this migration to fail.
-- We enforce NOT NULL after deleting legacy categories.

CREATE UNIQUE INDEX IF NOT EXISTS categories_sort_order_uq
  ON public.categories(sort_order);

-- A strict mapping table (old_name -> new_name)
CREATE TEMP TABLE _category_name_map (
  old_name text PRIMARY KEY,
  new_name text NOT NULL
);

INSERT INTO _category_name_map (old_name, new_name) VALUES
  ('Versicherungen', 'Einkommen & Existenz'),
  ('Gewerbeversicherung', 'Einkommen & Existenz'),
  ('Geldanlage', 'Einkommen & Existenz'),
  ('Strom & Energie', 'Alltag & Fixkosten'),
  ('Investmentfonds & ETF-Beratung', 'Ruhestand & Vermögen'),
  ('Investmentfonds und ETF-Beratung', 'Ruhestand & Vermögen'),
  ('Immobilien', 'Immobilien & Finanzierung'),
  ('Baufinanzierung', 'Immobilien & Finanzierung'),
  ('Altersvorsorge', 'Ruhestand & Vermögen'),
  -- local-only legacy value seen in some DBs (safe to include even if absent)
  ('alpha', 'Immobilien & Finanzierung');

-- ---------------------------------------------------------------------
-- Step 3) Remap advisor category references
-- (In this schema advisors reference categories directly: advisors.service_category_id)
-- ---------------------------------------------------------------------
DO $$
DECLARE
  unmapped text;
  missing_count integer;
BEGIN
  -- If any advisor points to a legacy category name that isn't mapped, abort.
  SELECT string_agg(DISTINCT oc.name, ', ' ORDER BY oc.name)
    INTO unmapped
  FROM public.advisors a
  JOIN _old_categories oc ON oc.id = a.service_category_id
  LEFT JOIN _category_name_map m ON m.old_name = oc.name
  WHERE a.service_category_id IS NOT NULL
    AND m.old_name IS NULL;

  IF unmapped IS NOT NULL THEN
    RAISE EXCEPTION 'Unmapped advisor category names found: %', unmapped;
  END IF;

  -- If any advisor has NULL service_category_id, abort (do not guess).
  SELECT COUNT(*) INTO missing_count
  FROM public.advisors
  WHERE service_category_id IS NULL;

  IF missing_count > 0 THEN
    RAISE EXCEPTION 'Found % advisors with NULL service_category_id. Aborting (no guessing).', missing_count;
  END IF;
END $$;

UPDATE public.advisors a
SET service_category_id = nc.id
FROM _old_categories oc
JOIN _category_name_map m ON m.old_name = oc.name
JOIN public.categories nc ON nc.name = m.new_name
WHERE a.service_category_id = oc.id;

-- Confirm remap resulted in non-null, valid references
DO $$
DECLARE
  bad_count integer;
BEGIN
  SELECT COUNT(*) INTO bad_count
  FROM public.advisors a
  LEFT JOIN public.categories c ON c.id = a.service_category_id
  WHERE a.service_category_id IS NULL OR c.id IS NULL;

  IF bad_count > 0 THEN
    RAISE EXCEPTION 'Advisor remap failed: % advisors have invalid/non-null category reference.', bad_count;
  END IF;

  -- Enforce advisor service_category_id NOT NULL after successful remap
  ALTER TABLE public.advisors
    ALTER COLUMN service_category_id SET NOT NULL;
END $$;

-- ---------------------------------------------------------------------
-- Step 4) Remap contract category references to categories
-- Contracts are confirmed to use service_id (legacy) and we will drop it.
-- We backfill contracts.category_id.
-- ---------------------------------------------------------------------
ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS category_id uuid;

DO $$
DECLARE
  has_service_id boolean;
  has_contract_categories boolean;
  unmapped text;
  missing integer;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'contracts'
      AND column_name = 'service_id'
  ) INTO has_service_id;

  IF NOT has_service_id THEN
    RAISE EXCEPTION 'Expected public.contracts.service_id to exist for remap, but it does not.';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'contract_categories'
  ) INTO has_contract_categories;

  IF has_contract_categories THEN
    -- Snapshot contract_categories (it will be dropped later)
    CREATE TEMP TABLE _old_contract_categories AS
    SELECT id, name
    FROM public.contract_categories;

    -- Abort on unmapped contract category names referenced by contracts
    SELECT string_agg(DISTINCT occ.name, ', ' ORDER BY occ.name)
      INTO unmapped
    FROM public.contracts ct
    JOIN _old_contract_categories occ ON occ.id = ct.service_id
    LEFT JOIN _category_name_map m ON m.old_name = occ.name
    WHERE ct.service_id IS NOT NULL
      AND m.old_name IS NULL;

    IF unmapped IS NOT NULL THEN
      RAISE EXCEPTION 'Unmapped contract category names found (from contract_categories): %', unmapped;
    END IF;

    -- Abort if any contract has NULL service_id (do not guess)
    SELECT COUNT(*) INTO missing
    FROM public.contracts
    WHERE service_id IS NULL;

    IF missing > 0 THEN
      RAISE EXCEPTION 'Found % contracts with NULL service_id. Aborting (no guessing).', missing;
    END IF;

    -- Primary path: service_id -> contract_categories
    UPDATE public.contracts ct
    SET category_id = nc.id
    FROM _old_contract_categories occ
    JOIN _category_name_map m ON m.old_name = occ.name
    JOIN public.categories nc ON nc.name = m.new_name
    WHERE ct.service_id = occ.id;
  END IF;
END $$;

-- Fallback path (defensive): if service_id actually referenced legacy categories
UPDATE public.contracts ct
SET category_id = nc.id
FROM _old_categories oc
JOIN _category_name_map m ON m.old_name = oc.name
JOIN public.categories nc ON nc.name = m.new_name
WHERE ct.category_id IS NULL
  AND ct.service_id = oc.id;

-- Validate all contracts now have category_id
DO $$
DECLARE
  bad_count integer;
BEGIN
  SELECT COUNT(*) INTO bad_count
  FROM public.contracts ct
  LEFT JOIN public.categories c ON c.id = ct.category_id
  WHERE ct.category_id IS NULL OR c.id IS NULL;

  IF bad_count > 0 THEN
    RAISE EXCEPTION 'Contract remap failed: % contracts have invalid/non-null category_id.', bad_count;
  END IF;

  -- Enforce contract category_id NOT NULL after successful remap
  ALTER TABLE public.contracts
    ALTER COLUMN category_id SET NOT NULL;
END $$;

-- ---------------------------------------------------------------------
-- Step 5) After confirmed remap, drop old contract category columns
-- ---------------------------------------------------------------------
ALTER TABLE public.contracts
  DROP COLUMN IF EXISTS sub_category_id;

ALTER TABLE public.contracts
  DROP COLUMN IF EXISTS service_id;

-- ---------------------------------------------------------------------
-- Step 6) Drop obsolete tables
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS public.sub_categories;
DROP TABLE IF EXISTS public.contract_categories;

-- ---------------------------------------------------------------------
-- Step 7) Now it is safe to delete legacy categories
-- (all references were remapped above)
-- ---------------------------------------------------------------------
DELETE FROM public.categories c
WHERE c.id IN (SELECT id FROM _old_categories);

-- Now it is safe to enforce NOT NULL on sort_order
ALTER TABLE public.categories
  ALTER COLUMN sort_order SET NOT NULL;

COMMIT;
