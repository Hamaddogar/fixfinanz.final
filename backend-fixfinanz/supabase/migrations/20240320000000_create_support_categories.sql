-- Create support_categories table
CREATE TABLE support_categories (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) NOT NULL,
    status INTEGER NOT NULL DEFAULT 1 CHECK (status IN (1, 2)), -- 1: ACTIVE, 2: INACTIVE
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    UNIQUE(user_id, slug)
);

-- Create index for faster lookups
CREATE INDEX idx_support_categories_user_id ON support_categories(user_id);
CREATE INDEX idx_support_categories_slug ON support_categories(slug);
CREATE INDEX idx_support_categories_is_deleted ON support_categories(is_deleted);

-- Enable Row Level Security
ALTER TABLE support_categories ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own non-deleted support categories"
    ON support_categories FOR SELECT
    USING (auth.uid() = user_id AND is_deleted = FALSE);

CREATE POLICY "Users can insert their own support categories"
    ON support_categories FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own non-deleted support categories"
    ON support_categories FOR UPDATE
    USING (auth.uid() = user_id AND is_deleted = FALSE)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can soft delete their own support categories"
    ON support_categories FOR UPDATE
    USING (auth.uid() = user_id AND is_deleted = FALSE)
    WITH CHECK (auth.uid() = user_id AND is_deleted = TRUE);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = TIMEZONE('utc'::text, NOW());
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_support_categories_updated_at
    BEFORE UPDATE ON support_categories
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column(); 