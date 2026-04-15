-- Migration: Update Financial Advisor Roles to New System
-- Description: Migrate existing 'financial-advisor' records to 'premium-financial-advisor'

-- Update existing 'financial-advisor' records to 'premium-financial-advisor'
UPDATE users
SET role = 'premium-financial-advisor'
WHERE role = 'financial-advisor';
