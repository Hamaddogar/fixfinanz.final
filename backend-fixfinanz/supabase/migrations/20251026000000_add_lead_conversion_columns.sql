-- Add columns for lead conversion system (Phase 4)
-- Migration: Add invitation tracking to customers table

ALTER TABLE customers 
ADD COLUMN IF NOT EXISTS invitation_token TEXT,
ADD COLUMN IF NOT EXISTS invitation_sent_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS is_converted BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS invitation_expires_at TIMESTAMP WITH TIME ZONE;

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_customers_invitation_token ON customers(invitation_token);
CREATE INDEX IF NOT EXISTS idx_customers_is_converted ON customers(is_converted);

-- Add comments to document the columns
COMMENT ON COLUMN customers.invitation_token IS 'Unique token for invitation link to convert lead to user';
COMMENT ON COLUMN customers.invitation_sent_at IS 'Timestamp when invitation email was sent';
COMMENT ON COLUMN customers.is_converted IS 'Whether the lead has been converted to a registered user';
COMMENT ON COLUMN customers.invitation_expires_at IS 'Timestamp when invitation link expires (7 days from send)';

