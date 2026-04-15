-- Create an enum type for marital status
CREATE TYPE marital_status AS ENUM ('single', 'married', 'divorced', 'widowed', 'separated', 'civil_partnership');

-- Create an enum type for housing situation
CREATE TYPE housing_situation AS ENUM ('rent', 'own', 'living_with_family', 'other');

-- Create an enum type for customer status
CREATE TYPE customer_status AS ENUM ('active', 'inactive', 'pending', 'rejected');

-- Create an enum type for invitation status
CREATE TYPE invitation_status AS ENUM ('sent', 'accepted', 'rejected', 'pending');

-- Create the customers table (based on profiles but with additional columns)
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID UNIQUE NOT NULL,
  consultant_id UUID REFERENCES auth.users(id),
  deal_id UUID,
  consultant_field_id UUID,
  username TEXT,
  avatar_url TEXT,
  company_name TEXT,
  dob DATE,
  marital_status marital_status,
  title TEXT,
  occupation TEXT,
  nationality TEXT,
  employer TEXT,
  employment_status TEXT,
  education TEXT,
  monthly_income NUMERIC,
  monthly_expenses NUMERIC,
  housing_situation housing_situation,
  signature TEXT,
  news TEXT,
  manual BOOLEAN DEFAULT FALSE,
  invitation_status invitation_status DEFAULT 'pending',
  reminder_datetime TIMESTAMPTZ,
  reminder_sent BOOLEAN DEFAULT FALSE,
  transferred BOOLEAN DEFAULT FALSE,
  status customer_status DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create RLS policies
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;

-- Policy to allow users to view their own profile
CREATE POLICY "Users can view their own customer profile"
  ON customers FOR SELECT
  USING (auth.uid() = user_id);

-- Policy to allow users to update their own profile
CREATE POLICY "Users can update their own customer profile"
  ON customers FOR UPDATE
  USING (auth.uid() = user_id);

-- Policy to allow admins and finance advisors to view all profiles
CREATE POLICY "Admins and Finance Advisors can view all customer profiles"
  ON customers FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE id = auth.uid() AND (raw_user_meta_data->>'role' = 'admin' OR raw_user_meta_data->>'role' = 'financial-advisor')
    )
  );

-- Policy to allow admins to update all profiles
CREATE POLICY "Admins can update all customer profiles"
  ON customers FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE id = auth.uid() AND raw_user_meta_data->>'role' = 'admin'
    )
  );

-- Function to migrate data from profiles to customers
CREATE OR REPLACE FUNCTION migrate_profiles_to_customers()
RETURNS void AS $$
BEGIN
  INSERT INTO customers (
    id, user_id, username, email, first_name, last_name, avatar_url, 
    facebook_url, instagram_url, linkedin_url, twitter_url, website, 
    broker, postal_code, country, company_name, phone, city, state, 
    address, bio, dob, employer, employment_status, education, created_at, updated_at
  )
  SELECT 
    id, user_id, username, email, first_name, last_name, avatar_url, 
    facebook_url, instagram_url, linkedin_url, twitter_url, website, 
    broker, postal_code, country, company_name, phone, city, state, 
    address, bio, dob, employer, employment_status, education, created_at, updated_at
  FROM profiles
  ON CONFLICT (user_id) DO NOTHING;
END;
$$ LANGUAGE plpgsql;