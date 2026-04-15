-- Add index on advisors.user_id for faster joins with users table
CREATE INDEX IF NOT EXISTS idx_advisors_user_id ON advisors(user_id);

-- Add index on users for faster lookups
CREATE INDEX IF NOT EXISTS idx_users_id ON users(id);

-- Comment
COMMENT ON INDEX idx_advisors_user_id IS 'Improves performance when joining advisors with users table';
