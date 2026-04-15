-- Add deactivated_at and deactivated_by fields to users table for soft delete
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS deactivated_by UUID REFERENCES public.users(id);

-- Create index for deactivated_at for performance
CREATE INDEX IF NOT EXISTS users_deactivated_at_idx ON public.users (deactivated_at);

-- Add comments for documentation
COMMENT ON COLUMN public.users.deactivated_at IS 'Timestamp when the user account was deactivated (soft deleted)';
COMMENT ON COLUMN public.users.deactivated_by IS 'User ID who deactivated this account (self or admin)';