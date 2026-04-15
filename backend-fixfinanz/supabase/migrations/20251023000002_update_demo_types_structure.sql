-- Update demo_types table structure to match the new schema

-- Drop existing table if it has wrong structure
DROP TABLE IF EXISTS public.demo_types CASCADE;

-- Create demo_types table with correct structure
CREATE TABLE public.demo_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL UNIQUE,
  firstname_lastname BOOLEAN DEFAULT true,
  email BOOLEAN DEFAULT true,
  mobile_phone BOOLEAN DEFAULT true,
  office_phone BOOLEAN DEFAULT false,
  company_name BOOLEAN DEFAULT false,
  answer_options JSONB DEFAULT '[]'::jsonb,
  customer_type VARCHAR(50) DEFAULT 'B2C',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION update_demo_types_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER demo_types_updated_at
BEFORE UPDATE ON public.demo_types
FOR EACH ROW
EXECUTE FUNCTION update_demo_types_updated_at();

-- Add RLS policies
ALTER TABLE public.demo_types ENABLE ROW LEVEL SECURITY;

-- Admin can do everything
CREATE POLICY "Admins can manage demo types"
ON public.demo_types
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.users
    WHERE users.id = auth.uid()
    AND users.role = 'admin'
  )
);

-- Insert default demo types
INSERT INTO public.demo_types (name, firstname_lastname, email, mobile_phone, office_phone, company_name, answer_options, customer_type)
VALUES
  ('BKV', true, true, true, false, true, '[{"question": "What coverage are you interested in?", "answers": ["Full coverage", "Partial coverage", "Need consultation"]}]'::jsonb, 'B2B'),
  ('BauFi', true, true, true, true, true, '[{"question": "What type of financing?", "answers": ["New mortgage", "Refinancing", "Construction loan"]}, {"question": "Property value range?", "answers": ["Under 200k", "200k-500k", "Over 500k"]}]'::jsonb, 'B2C'),
  ('PKV', true, true, true, false, false, '[{"question": "Current insurance status?", "answers": ["No insurance", "Switching providers", "Additional coverage"]}]'::jsonb, 'B2C'),
  ('KFZ', true, true, true, false, false, '[{"question": "Vehicle type?", "answers": ["Car", "Motorcycle", "Commercial vehicle"]}]'::jsonb, 'B2C'),
  ('Altersvorsorge', true, true, true, false, false, '[{"question": "Retirement planning goal?", "answers": ["Start planning", "Optimize existing", "Consultation needed"]}]'::jsonb, 'B2C');

-- Add index on name for faster lookups
CREATE INDEX idx_demo_types_name ON public.demo_types(name);

-- Grant permissions
GRANT SELECT ON public.demo_types TO anon;
GRANT ALL ON public.demo_types TO authenticated;
