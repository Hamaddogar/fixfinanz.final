-- Create CEO-specific companies table and migrate existing CEO-created company records
-- NOTE: "companies" remains for advisor/admin/public company usage.

-- 1) Create ceo_companies table
CREATE TABLE IF NOT EXISTS ceo_companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active',
  address TEXT,
  number_of_employees INTEGER,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ceo_companies_created_by ON ceo_companies(created_by);
CREATE INDEX IF NOT EXISTS idx_ceo_companies_is_deleted ON ceo_companies(is_deleted);

-- 2) Ensure customers table can reference CEO companies separately
ALTER TABLE customers
  ADD COLUMN IF NOT EXISTS ceo_company_id UUID REFERENCES ceo_companies(id);

CREATE INDEX IF NOT EXISTS idx_customers_ceo_company_id ON customers(ceo_company_id);

-- 3) Migrate existing CEO-created company rows from companies -> ceo_companies
-- We keep the same IDs to avoid breaking any references created during early development.
INSERT INTO ceo_companies (id, name, created_by, status, address, number_of_employees, is_deleted, created_at, updated_at)
SELECT c.id, c.name, c.created_by, COALESCE(c.status, 'active'), c.address, c.number_of_employees, COALESCE(c.is_deleted, false),
       COALESCE(c.created_at, now()), COALESCE(c.updated_at, now())
FROM companies c
WHERE c.created_by IN (SELECT id FROM users WHERE role = 'ceo')
ON CONFLICT (id) DO NOTHING;

-- 4) Move any customer links that incorrectly used customers.company_id for CEO companies
-- After this, ceo employees should use customers.ceo_company_id.
UPDATE customers
SET ceo_company_id = company_id,
    company_id = NULL
WHERE company_id IN (SELECT id FROM ceo_companies);

-- 5) Re-point users.assigned_company FK from companies -> ceo_companies
-- (Column already exists from a previous migration.)
ALTER TABLE users
  DROP CONSTRAINT IF EXISTS users_assigned_company_fkey;

ALTER TABLE users
  ADD CONSTRAINT users_assigned_company_fkey
  FOREIGN KEY (assigned_company) REFERENCES ceo_companies(id);

CREATE INDEX IF NOT EXISTS idx_users_assigned_company ON users(assigned_company);
