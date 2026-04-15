-- Create enum for employment status
CREATE TYPE employment_status AS ENUM (
  'FULL_TIME',
  'PART_TIME',
  'SELF_EMPLOYED',
  'UNEMPLOYED',
  'PENSIONER'
);

-- Create role table
CREATE TABLE role (
  id SERIAL PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE,
  name TEXT UNIQUE NOT NULL,
  permissions JSONB
);

-- Create users table
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE,
  email TEXT UNIQUE NOT NULL,
  hash TEXT,
  status BOOLEAN DEFAULT false NOT NULL,
  google_id TEXT UNIQUE,
  role_id INTEGER NOT NULL REFERENCES role(id) ON DELETE CASCADE
);

-- Create profiles table
CREATE TABLE profiles (
  id SERIAL PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE,
  avatar TEXT,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  dob TIMESTAMP WITH TIME ZONE,
  gender TEXT,
  phone TEXT,
  city TEXT,
  state TEXT,
  country TEXT,
  address TEXT,
  zip TEXT,
  bio TEXT,
  sign TEXT,
  marital_status TEXT,
  monthly_income DECIMAL(10,2),
  monthly_expense DECIMAL(10,2),
  living_situation TEXT,
  employer TEXT,
  employer_status employment_status,
  language TEXT,
  education TEXT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE(user_id)
);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = TIMEZONE('utc'::text, NOW());
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
CREATE TRIGGER update_role_updated_at
  BEFORE UPDATE ON role
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Create RLS policies
ALTER TABLE role ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Role policies
CREATE POLICY "Allow public read access to roles"
  ON role FOR SELECT
  TO authenticated
  USING (true);

-- Users policies
CREATE POLICY "Allow users to read their own data"
  ON users FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Allow users to update their own data"
  ON users FOR UPDATE
  TO authenticated
  USING (auth.uid() = id);

-- Profiles policies
CREATE POLICY "Allow users to read their own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Allow users to update their own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

-- Insert default roles
INSERT INTO role (name, permissions) VALUES
  ('User', '{"permissions": ["read"]}'),
  ('Admin', '{"permissions": ["read", "write", "delete"]}'); 