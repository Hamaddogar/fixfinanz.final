-- Create lead_activities table
CREATE TABLE IF NOT EXISTS public.lead_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('telephone', 'email')),
    from TEXT NOT NULL,
    achieved BOOLEAN NOT NULL DEFAULT false,
    date DATE NOT NULL,
    time TIME NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    deleted_at TIMESTAMP WITH TIME ZONE
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_lead_activities_customer_id ON public.lead_activities(customer_id);
CREATE INDEX IF NOT EXISTS idx_lead_activities_user_id ON public.lead_activities(user_id);
CREATE INDEX IF NOT EXISTS idx_lead_activities_deleted_at ON public.lead_activities(deleted_at);

-- Enable Row Level Security
ALTER TABLE public.lead_activities ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own lead activities"
    ON public.lead_activities
    FOR SELECT
    TO authenticated
    USING (
        user_id = auth.uid() OR
        EXISTS (
            SELECT 1 FROM public.customers
            WHERE customers.id = lead_activities.customer_id
            AND customers.consultant_id = auth.uid()
        )
    );

CREATE POLICY "Users can create lead activities for their customers"
    ON public.lead_activities
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.customers
            WHERE customers.id = lead_activities.customer_id
            AND customers.consultant_id = auth.uid()
        )
    );

CREATE POLICY "Users can update their own lead activities"
    ON public.lead_activities
    FOR UPDATE
    TO authenticated
    USING (
        user_id = auth.uid() OR
        EXISTS (
            SELECT 1 FROM public.customers
            WHERE customers.id = lead_activities.customer_id
            AND customers.consultant_id = auth.uid()
        )
    )
    WITH CHECK (
        user_id = auth.uid() OR
        EXISTS (
            SELECT 1 FROM public.customers
            WHERE customers.id = lead_activities.customer_id
            AND customers.consultant_id = auth.uid()
        )
    );

CREATE POLICY "Users can delete their own lead activities"
    ON public.lead_activities
    FOR DELETE
    TO authenticated
    USING (
        user_id = auth.uid() OR
        EXISTS (
            SELECT 1 FROM public.customers
            WHERE customers.id = lead_activities.customer_id
            AND customers.consultant_id = auth.uid()
        )
    );

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger for updated_at
CREATE TRIGGER handle_lead_activities_updated_at
    BEFORE UPDATE ON public.lead_activities
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at(); 