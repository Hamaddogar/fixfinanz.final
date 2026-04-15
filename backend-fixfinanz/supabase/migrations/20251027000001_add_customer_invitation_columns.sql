-- Add invitation columns to customers table for lead conversion
ALTER TABLE customers 
ADD COLUMN IF NOT EXISTS invitation_token TEXT,
ADD COLUMN IF NOT EXISTS invitation_sent_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS invitation_expires_at TIMESTAMP WITH TIME ZONE;

-- Create index for fast token lookups
CREATE INDEX IF NOT EXISTS idx_customers_invitation_token ON customers(invitation_token);

-- Add comment for documentation
COMMENT ON COLUMN customers.invitation_token IS 'Secure token for lead invitation email link';
COMMENT ON COLUMN customers.invitation_sent_at IS 'Timestamp when invitation email was sent';
COMMENT ON COLUMN customers.invitation_expires_at IS 'Timestamp when invitation token expires (7 days)';

