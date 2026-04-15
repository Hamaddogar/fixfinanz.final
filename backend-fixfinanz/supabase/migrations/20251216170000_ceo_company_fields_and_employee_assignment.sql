-- CEO Business Area enhancements
-- Adds additional fields required for CEO company management UI

-- Extend companies table with CEO-specific fields
ALTER TABLE companies
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS number_of_employees INTEGER;

CREATE INDEX IF NOT EXISTS idx_companies_created_by ON companies(created_by);

-- Track assigned company directly on users (requested), in addition to customers.company_id
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS assigned_company UUID REFERENCES companies(id);

CREATE INDEX IF NOT EXISTS idx_users_assigned_company ON users(assigned_company);
