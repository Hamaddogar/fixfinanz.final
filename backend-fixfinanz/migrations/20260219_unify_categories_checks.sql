-- Unified categories migration verification queries
-- Use this file to validate BEFORE and AFTER running:
--   fixfinanz-backend/migrations/20260219_unify_categories.sql

-- ==========================================================
-- BEFORE (preflight checks)
-- ==========================================================

-- 0) Do we already have sort_order?
SELECT EXISTS (
  SELECT 1
  FROM information_schema.columns
  WHERE table_schema='public'
    AND table_name='categories'
    AND column_name='sort_order'
) AS has_sort_order;

-- 1) Advisors with NULL category (migration ABORTS if > 0)
SELECT COUNT(*) AS advisors_missing_service_category_id
FROM public.advisors
WHERE service_category_id IS NULL;

-- 2) Contracts with NULL service_id (migration ABORTS if > 0)
-- If this errors, your contracts table might already be migrated.
SELECT COUNT(*) AS contracts_missing_service_id
FROM public.contracts
WHERE service_id IS NULL;

-- 3) If contract_categories exists: show which names are referenced by contracts
SELECT cc.name, COUNT(*) AS contracts_count
FROM public.contracts ct
JOIN public.contract_categories cc ON cc.id = ct.service_id
GROUP BY cc.name
ORDER BY contracts_count DESC, cc.name;

-- 4) Unmapped legacy names check (if any rows appear here, STOP)
WITH mapped(old_name) AS (
  VALUES
    ('Versicherungen'),
    ('Gewerbeversicherung'),
    ('Geldanlage'),
    ('Strom & Energie'),
    ('Investmentfonds & ETF-Beratung'),
    ('Investmentfonds und ETF-Beratung'),
    ('Immobilien'),
    ('Baufinanzierung'),
    ('Altersvorsorge')
)
SELECT DISTINCT cc.name AS unmapped_contract_category_name
FROM public.contracts ct
JOIN public.contract_categories cc ON cc.id = ct.service_id
LEFT JOIN mapped m ON m.old_name = cc.name
WHERE m.old_name IS NULL
ORDER BY cc.name;

WITH mapped(old_name) AS (
  VALUES
    ('Versicherungen'),
    ('Gewerbeversicherung'),
    ('Geldanlage'),
    ('Strom & Energie'),
    ('Investmentfonds & ETF-Beratung'),
    ('Investmentfonds und ETF-Beratung'),
    ('Immobilien'),
    ('Baufinanzierung'),
    ('Altersvorsorge')
)
SELECT DISTINCT c.name AS unmapped_advisor_category_name
FROM public.advisors a
JOIN public.categories c ON c.id = a.service_category_id
LEFT JOIN mapped m ON m.old_name = c.name
WHERE m.old_name IS NULL
ORDER BY c.name;

-- ==========================================================
-- RUN MIGRATION (manual step)
-- ==========================================================
-- Execute:
--   fixfinanz-backend/migrations/20260219_unify_categories.sql
-- If it fails, copy the exact error message.

-- ==========================================================
-- AFTER (verification checks)
-- ==========================================================

-- A0) Confirm sort_order exists
SELECT EXISTS (
  SELECT 1
  FROM information_schema.columns
  WHERE table_schema='public'
    AND table_name='categories'
    AND column_name='sort_order'
) AS has_sort_order;

-- A1) Must be exactly 6 categories in sort_order 1..6
SELECT sort_order, id, name, image
FROM public.categories
ORDER BY sort_order ASC;

SELECT COUNT(*) AS categories_count
FROM public.categories;

WITH allowed(name, sort_order) AS (
  VALUES
    ('Einkommen & Existenz', 1),
    ('Gesundheit & Vorsorge', 2),
    ('Ruhestand & Vermögen', 3),
    ('Immobilien & Finanzierung', 4),
    ('Unternehmen & Mitarbeiter', 5),
    ('Alltag & Fixkosten', 6)
)
SELECT c.sort_order, c.name AS unexpected_or_wrong_order
FROM public.categories c
LEFT JOIN allowed a ON a.name = c.name AND a.sort_order = c.sort_order
WHERE a.name IS NULL
ORDER BY c.sort_order, c.name;

-- A2) Advisors must all reference a valid category
SELECT COUNT(*) AS advisors_with_invalid_category
FROM public.advisors a
LEFT JOIN public.categories c ON c.id = a.service_category_id
WHERE a.service_category_id IS NULL OR c.id IS NULL;

-- A3) Contracts must all reference a valid category_id
SELECT COUNT(*) AS contracts_with_invalid_category
FROM public.contracts ct
LEFT JOIN public.categories c ON c.id = ct.category_id
WHERE ct.category_id IS NULL OR c.id IS NULL;

-- A4) Ensure legacy columns/tables are gone
SELECT column_name
FROM information_schema.columns
WHERE table_schema='public'
  AND table_name='contracts'
  AND column_name IN ('service_id', 'sub_category_id')
ORDER BY column_name;

SELECT table_name
FROM information_schema.tables
WHERE table_schema='public'
  AND table_name IN ('sub_categories', 'contract_categories')
ORDER BY table_name;
