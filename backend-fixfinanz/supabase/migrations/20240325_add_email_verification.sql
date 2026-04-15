-- Add email verification fields to users table
ALTER TABLE public.users
ADD COLUMN email_verified BOOLEAN DEFAULT FALSE,
ADD COLUMN verification_token TEXT,
ADD COLUMN verification_token_expires_at TIMESTAMP WITH TIME ZONE;

-- Update RLS policies to consider email verification
DROP POLICY IF EXISTS "Users can view their own profile" ON public.users;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.users;

CREATE POLICY "Users can view their own profile"
ON public.users FOR SELECT
USING (auth.uid() = id AND (email_verified = true OR role = 'admin'));

CREATE POLICY "Users can update their own profile"
ON public.users FOR UPDATE
USING (auth.uid() = id AND (email_verified = true OR role = 'admin'));

-- Create function to generate verification token
CREATE OR REPLACE FUNCTION generate_verification_token()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN encode(gen_random_bytes(32), 'hex');
END;
$$;

-- Create function to verify email
CREATE OR REPLACE FUNCTION verify_email(token TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    UPDATE public.users
    SET email_verified = true,
        verification_token = NULL,
        verification_token_expires_at = NULL
    WHERE verification_token = token
    AND verification_token_expires_at > NOW()
    AND email_verified = false;
    
    RETURN FOUND;
END;
$$; 