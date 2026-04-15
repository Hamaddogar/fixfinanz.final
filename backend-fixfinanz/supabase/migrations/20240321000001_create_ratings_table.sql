-- Add average_rating column to advisors table
ALTER TABLE advisors ADD COLUMN IF NOT EXISTS average_rating DECIMAL(3,2) DEFAULT 0.00;

-- Create ratings table
CREATE TABLE IF NOT EXISTS ratings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    advisor_id UUID NOT NULL REFERENCES advisors(id) ON DELETE CASCADE,
    source TEXT NOT NULL,
    rating_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message TEXT,
    stars INTEGER NOT NULL CHECK (stars >= 1 AND stars <= 5),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_deleted BOOLEAN DEFAULT FALSE,
    UNIQUE(user_id, advisor_id, rating_by)
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_ratings_advisor_id ON ratings(advisor_id);
CREATE INDEX IF NOT EXISTS idx_ratings_user_id ON ratings(user_id);
CREATE INDEX IF NOT EXISTS idx_ratings_rating_by ON ratings(rating_by);

-- Create function to update advisor average rating
CREATE OR REPLACE FUNCTION update_advisor_average_rating()
RETURNS TRIGGER AS $$
BEGIN
    -- Calculate new average rating for the advisor
    UPDATE advisors
    SET average_rating = (
        SELECT AVG(stars)::DECIMAL(3,2)
        FROM ratings
        WHERE advisor_id = NEW.advisor_id
        AND is_deleted = FALSE
    )
    WHERE id = NEW.advisor_id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to update advisor average rating after insert or update
CREATE TRIGGER update_advisor_rating_after_rating_change
AFTER INSERT OR UPDATE ON ratings
FOR EACH ROW
EXECUTE FUNCTION update_advisor_average_rating();

-- Create trigger to update advisor average rating after delete
CREATE TRIGGER update_advisor_rating_after_rating_delete
AFTER DELETE ON ratings
FOR EACH ROW
EXECUTE FUNCTION update_advisor_average_rating();

-- Set up RLS policies
ALTER TABLE ratings ENABLE ROW LEVEL SECURITY;

-- Policy for users to view all ratings
CREATE POLICY "Users can view all ratings" ON ratings
    FOR SELECT USING (true);

-- Policy for users to create ratings
CREATE POLICY "Users can create ratings" ON ratings
    FOR INSERT WITH CHECK (auth.uid() = rating_by);

-- Policy for users to update their own ratings
CREATE POLICY "Users can update their own ratings" ON ratings
    FOR UPDATE USING (auth.uid() = rating_by);

-- Policy for users to delete their own ratings
CREATE POLICY "Users can delete their own ratings" ON ratings
    FOR DELETE USING (auth.uid() = rating_by); 