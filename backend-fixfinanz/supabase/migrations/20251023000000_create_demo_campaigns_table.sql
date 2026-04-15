-- Create demo_campaigns table
CREATE TABLE IF NOT EXISTS public.demo_campaigns (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(100),
    advisor_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    ad_image TEXT,
    number_of_leads INTEGER DEFAULT 0,
    cost_per_lead DECIMAL(10, 2),
    period VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create updated_at trigger function (if not exists)
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for updated_at
CREATE TRIGGER demo_campaigns_updated_at
    BEFORE UPDATE ON public.demo_campaigns
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_demo_campaigns_advisor_id ON public.demo_campaigns(advisor_id);
CREATE INDEX IF NOT EXISTS idx_demo_campaigns_type ON public.demo_campaigns(type);
CREATE INDEX IF NOT EXISTS idx_demo_campaigns_created_at ON public.demo_campaigns(created_at);

-- Enable Row Level Security (RLS)
ALTER TABLE public.demo_campaigns ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
-- Admins can read all demo campaigns
CREATE POLICY "Admins can read all demo campaigns" ON public.demo_campaigns 
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.users u
            WHERE u.id = auth.uid() AND u.role = 'admin'
        )
    );

-- Admins can insert demo campaigns
CREATE POLICY "Admins can insert demo campaigns" ON public.demo_campaigns 
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.users u
            WHERE u.id = auth.uid() AND u.role = 'admin'
        )
    );

-- Admins can update demo campaigns
CREATE POLICY "Admins can update demo campaigns" ON public.demo_campaigns 
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.users u
            WHERE u.id = auth.uid() AND u.role = 'admin'
        )
    );

-- Admins can delete demo campaigns
CREATE POLICY "Admins can delete demo campaigns" ON public.demo_campaigns 
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM public.users u
            WHERE u.id = auth.uid() AND u.role = 'admin'
        )
    );

-- Grant permissions
GRANT ALL ON public.demo_campaigns TO authenticated;
GRANT SELECT ON public.demo_campaigns TO anon;
