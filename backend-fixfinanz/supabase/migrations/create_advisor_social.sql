-- Create advisor_social table
CREATE TABLE IF NOT EXISTS advisor_social (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    facebook_url TEXT,
    instagram_url TEXT,
    linkedin_url TEXT,
    tiktok_url TEXT,
    twitter_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
    CONSTRAINT user_id_unique UNIQUE (user_id)
);

-- Set up Row Level Security
ALTER TABLE advisor_social ENABLE ROW LEVEL SECURITY;

-- Policy for users to view their own social profiles
CREATE POLICY "Users can view their own social profiles"
    ON advisor_social
    FOR SELECT
    USING (auth.uid() = user_id);

-- Policy for users to update their own social profiles
CREATE POLICY "Users can update their own social profiles"
    ON advisor_social
    FOR UPDATE
    USING (auth.uid() = user_id);

-- Policy for users to insert their own social profiles
CREATE POLICY "Users can insert their own social profiles"
    ON advisor_social
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Policy for users to delete their own social profiles
CREATE POLICY "Users can delete their own social profiles"
    ON advisor_social
    FOR DELETE
    USING (auth.uid() = user_id);

-- Policy for admins to view all social profiles
CREATE POLICY "Admins can view all social profiles"
    ON advisor_social
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM auth.users
            WHERE auth.users.id = auth.uid()
            AND auth.users.role = 'admin'
        )
    );

-- Policy for admins to update all social profiles
CREATE POLICY "Admins can update all social profiles"
    ON advisor_social
    FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM auth.users
            WHERE auth.users.id = auth.uid()
            AND auth.users.role = 'admin'
        )
    );

-- Policy for admins to insert social profiles
CREATE POLICY "Admins can insert social profiles"
    ON advisor_social
    FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM auth.users
            WHERE auth.users.id = auth.uid()
            AND auth.users.role = 'admin'
        )
    );

-- Policy for admins to delete social profiles
CREATE POLICY "Admins can delete social profiles"
    ON advisor_social
    FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM auth.users
            WHERE auth.users.id = auth.uid()
            AND auth.users.role = 'admin'
        )
    ); 