-- Add columns for review invitation system (ratings invitation tracking)

ALTER TABLE ratings 
ADD COLUMN IF NOT EXISTS invitation_token TEXT,
ADD COLUMN IF NOT EXISTS invitation_sent_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS invitation_opened_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS invitation_expires_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS invitation_status TEXT DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS moderation_status TEXT DEFAULT 'approved';

-- Optional: helpful indexes for common lookups
CREATE INDEX IF NOT EXISTS idx_ratings_invitation_token ON ratings(invitation_token);
CREATE INDEX IF NOT EXISTS idx_ratings_invitation_status ON ratings(invitation_status);
CREATE INDEX IF NOT EXISTS idx_ratings_moderation_status ON ratings(moderation_status);

-- Documentation
COMMENT ON COLUMN ratings.invitation_token IS 'Unique token for review invitation link';
COMMENT ON COLUMN ratings.invitation_sent_at IS 'Timestamp when invitation email was sent';
COMMENT ON COLUMN ratings.invitation_opened_at IS 'Timestamp when invitation link was opened';
COMMENT ON COLUMN ratings.invitation_expires_at IS 'Timestamp when invitation expires (7 days)';
COMMENT ON COLUMN ratings.invitation_status IS 'Status: pending, sent, opened, submitted';
COMMENT ON COLUMN ratings.moderation_status IS 'Moderation: approved, pending, rejected';
