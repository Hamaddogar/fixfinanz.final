-- Add company_id column to customers table
ALTER TABLE customers 
ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES companies(id);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_customers_company_id ON customers(company_id);

-- Update RLS policies to include company access
CREATE POLICY "Company members can view their company's customers"
    ON customers FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM companies
            WHERE companies.id = customers.company_id
            AND companies.created_by = auth.uid()
        )
    ); 