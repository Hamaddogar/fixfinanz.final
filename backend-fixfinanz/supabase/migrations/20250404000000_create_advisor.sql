CREATE TABLE advisors (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID UNIQUE NOT NULL REFERENCES auth.users(id),
  broker BOOLEAN DEFAULT FALSE,
  about TEXT,
  service_category_id UUID,
  service_title TEXT,
  service_details TEXT,
  service_price NUMERIC,
  is_visible BOOLEAN DEFAULT TRUE,
  company_id UUID,
  freelancer BOOLEAN DEFAULT FALSE,
  date_of_birth DATE,
  advisor_contract_accepted BOOLEAN DEFAULT FALSE,
  welcome_modal BOOLEAN DEFAULT TRUE,
  terms_and_conditions BOOLEAN DEFAULT FALSE,
  commission_level_settler INTEGER DEFAULT 0,
  commission_level_closer INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create RLS policies
ALTER TABLE advisors ENABLE ROW LEVEL SECURITY;

-- Policy to allow users to view their own advisor profile
CREATE POLICY "Users can view their own advisor profile"
  ON advisors FOR SELECT
  USING (auth.uid() = user_id);

-- Policy to allow users to update their own advisor profile
CREATE POLICY "Users can update their own advisor profile"
  ON advisors FOR UPDATE
  USING (auth.uid() = user_id);

-- Policy to allow admins to view all advisor profiles
CREATE POLICY "Admins can view all advisor profiles"
  ON advisors FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE id = auth.uid() AND raw_user_meta_data->>'role' = 'admin'
    )
  );

-- Policy to allow everyone to view visible advisor profiles
CREATE POLICY "Everyone can view visible advisor profiles"
  ON advisors FOR SELECT
  USING (is_visible = TRUE);

-- Policy to allow admins to update all advisor profiles
CREATE POLICY "Admins can update all advisor profiles"
  ON advisors FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE id = auth.uid() AND raw_user_meta_data->>'role' = 'admin'
    )
  );

-- Policy to allow admins to create advisor profiles
CREATE POLICY "Admins can create advisor profiles"
  ON advisors FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE id = auth.uid() AND raw_user_meta_data->>'role' = 'admin'
    )
  );

-- Policy to allow admins to delete advisor profiles
CREATE POLICY "Admins can delete advisor profiles"
  ON advisors FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE id = auth.uid() AND raw_user_meta_data->>'role' = 'admin'
    )
  );