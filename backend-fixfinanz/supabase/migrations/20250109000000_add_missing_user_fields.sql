-- Add missing fields to users table that are referenced in code but don't exist in schema
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS lead_email TEXT,
ADD COLUMN IF NOT EXISTS lead_phone TEXT,
ADD COLUMN IF NOT EXISTS website TEXT,
ADD COLUMN IF NOT EXISTS signup BOOLEAN DEFAULT FALSE;

-- Create index for lead_email for performance
CREATE INDEX IF NOT EXISTS users_lead_email_idx ON public.users (lead_email);
CREATE INDEX IF NOT EXISTS users_lead_phone_idx ON public.users (lead_phone);

-- Add comment for documentation
COMMENT ON COLUMN public.users.lead_email IS 'Email address for lead tracking and invitations';
COMMENT ON COLUMN public.users.lead_phone IS 'Phone number for lead tracking and contact';
COMMENT ON COLUMN public.users.website IS 'User or business website URL';
COMMENT ON COLUMN public.users.signup IS 'Whether the user has completed signup process'; 