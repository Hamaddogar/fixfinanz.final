-- Create customer_stage table
CREATE TABLE IF NOT EXISTS public.customer_stage (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    customer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    stage_id UUID NOT NULL REFERENCES public.stages(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(customer_id, stage_id)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_customer_stage_customer_id ON public.customer_stage(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_stage_stage_id ON public.customer_stage(stage_id);
CREATE INDEX IF NOT EXISTS idx_customer_stage_created_at ON public.customer_stage(created_at);

-- Enable RLS
ALTER TABLE public.customer_stage ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can view their own customer stages"
    ON public.customer_stage
    FOR SELECT
    USING (
        customer_id IN (
            SELECT id FROM public.users
            WHERE consultant_id = auth.uid()
        )
    );

CREATE POLICY "Users can insert their own customer stages"
    ON public.customer_stage
    FOR INSERT
    WITH CHECK (
        customer_id IN (
            SELECT id FROM public.users
            WHERE consultant_id = auth.uid()
        )
    );

CREATE POLICY "Users can update their own customer stages"
    ON public.customer_stage
    FOR UPDATE
    USING (
        customer_id IN (
            SELECT id FROM public.users
            WHERE consultant_id = auth.uid()
        )
    )
    WITH CHECK (
        customer_id IN (
            SELECT id FROM public.users
            WHERE consultant_id = auth.uid()
        )
    );

CREATE POLICY "Users can delete their own customer stages"
    ON public.customer_stage
    FOR DELETE
    USING (
        customer_id IN (
            SELECT id FROM public.users
            WHERE consultant_id = auth.uid()
        )
    );

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_customer_stage_updated_at
    BEFORE UPDATE ON public.customer_stage
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column(); 