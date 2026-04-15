-- Create user_day_targets table
CREATE TABLE user_day_targets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id),
    call INTEGER DEFAULT 0,
    telephone INTEGER DEFAULT 0,
    video INTEGER DEFAULT 0,
    sale_volumn DECIMAL(10,2) DEFAULT 0,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE user_day_targets ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own targets"
    ON user_day_targets FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own targets"
    ON user_day_targets FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own targets"
    ON user_day_targets FOR UPDATE
    USING (auth.uid() = user_id);

-- Create updated_at trigger
CREATE TRIGGER set_updated_at
    BEFORE UPDATE ON user_day_targets
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();