-- Create meta_campaigns table
CREATE TABLE IF NOT EXISTS public.meta_campaigns (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    pipeline_id UUID NOT NULL REFERENCES public.pipelines(id) ON DELETE CASCADE,
    stage_id UUID NOT NULL REFERENCES public.stages(id) ON DELETE CASCADE,
    
    -- API fields (no database relations)
    account_id VARCHAR(255),
    account_name VARCHAR(255),
    ads_id VARCHAR(255),
    
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'paused', 'completed', 'draft')),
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
CREATE TRIGGER meta_campaigns_updated_at
    BEFORE UPDATE ON public.meta_campaigns
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_meta_campaigns_user_id ON public.meta_campaigns(user_id);
CREATE INDEX IF NOT EXISTS idx_meta_campaigns_customer_id ON public.meta_campaigns(customer_id);
CREATE INDEX IF NOT EXISTS idx_meta_campaigns_pipeline_id ON public.meta_campaigns(pipeline_id);
CREATE INDEX IF NOT EXISTS idx_meta_campaigns_stage_id ON public.meta_campaigns(stage_id);
CREATE INDEX IF NOT EXISTS idx_meta_campaigns_status ON public.meta_campaigns(status);
CREATE INDEX IF NOT EXISTS idx_meta_campaigns_account_id ON public.meta_campaigns(account_id);
CREATE INDEX IF NOT EXISTS idx_meta_campaigns_ads_id ON public.meta_campaigns(ads_id);
CREATE INDEX IF NOT EXISTS idx_meta_campaigns_created_at ON public.meta_campaigns(created_at);

-- Enable Row Level Security (RLS)
ALTER TABLE public.meta_campaigns ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
-- Users can read their own campaigns
CREATE POLICY "Users can read own campaigns" ON public.meta_campaigns 
    FOR SELECT USING (auth.uid() = user_id);

-- Users can insert their own campaigns
CREATE POLICY "Users can insert own campaigns" ON public.meta_campaigns 
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Users can update their own campaigns
CREATE POLICY "Users can update own campaigns" ON public.meta_campaigns 
    FOR UPDATE USING (auth.uid() = user_id);

-- Users can delete their own campaigns
CREATE POLICY "Users can delete own campaigns" ON public.meta_campaigns 
    FOR DELETE USING (auth.uid() = user_id);

-- Admin users can do everything (optional)
CREATE POLICY "Admins can do everything on campaigns" ON public.meta_campaigns 
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.users u
            WHERE u.id = auth.uid() AND u.email LIKE '%@admin.%'
        )
    );

-- Grant permissions
GRANT ALL ON public.meta_campaigns TO authenticated;
GRANT SELECT ON public.meta_campaigns TO anon;

-- Insert sample data (assuming related tables exist)
-- Note: You'll need to replace these UUIDs with actual IDs from your related tables
INSERT INTO public.meta_campaigns (
    user_id, 
    name, 
    customer_id, 
    pipeline_id, 
    stage_id, 
    account_id, 
    account_name, 
    ads_id, 
    status
) VALUES
(
    'a1b2c3d4-1234-5678-9101-112131415161',
    'Summer Sale Campaign',
    '550e8400-e29b-41d4-a716-446655440001', -- Replace with actual customer_id
    '550e8400-e29b-41d4-a716-446655440002', -- Replace with actual pipeline_id
    '550e8400-e29b-41d4-a716-446655440003', -- Replace with actual stage_id
    'meta_acc_12345',
    'Company Meta Ad Account',
    'ad_67890',
    'active'
),
(
    'a1b2c3d4-1234-5678-9101-112131415161',
    'Black Friday Promotion',
    '550e8400-e29b-41d4-a716-446655440001',
    '550e8400-e29b-41d4-a716-446655440002',
    '550e8400-e29b-41d4-a716-446655440003',
    'meta_acc_12345',
    'Company Meta Ad Account',
    'ad_67891',
    'active'
),
(
    'a1b2c3d4-1234-5678-9101-112131415161',
    'Holiday Campaign',
    '550e8400-e29b-41d4-a716-446655440001',
    '550e8400-e29b-41d4-a716-446655440002',
    '550e8400-e29b-41d4-a716-446655440003',
    'meta_acc_54321',
    'Secondary Meta Account',
    NULL, -- ads_id is nullable
    'draft'
);