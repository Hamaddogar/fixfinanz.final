-- Create contract_categories table
CREATE TABLE contract_categories (
    id uuid default uuid_generate_v4() primary key
    user_id UUID NOT NULL REFERENCES auth.users(id),
    name VARCHAR(255) NOT NULL,
    image TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create companies table
CREATE TABLE companies (
    id uuid default uuid_generate_v4() primary key
    name VARCHAR(255) NOT NULL,
    created_by UUID NOT NULL REFERENCES auth.users(id),
    status VARCHAR(255) NOT NULL DEFAULT 'active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create pipelines table
CREATE TABLE pipelines (
    id uuid default uuid_generate_v4() primary key
    user_id UUID NOT NULL REFERENCES auth.users(id),
    name VARCHAR(255) NOT NULL,
    source VARCHAR(250) NOT NULL,
    type VARCHAR(255) NOT NULL DEFAULT 'normal',
    slug VARCHAR(255) NOT NULL UNIQUE,
    company_id BIGINT REFERENCES companies(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create stages table
CREATE TABLE stages (
    id uuid default uuid_generate_v4() primary key
    pipeline_id BIGINT NOT NULL REFERENCES pipelines(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    color VARCHAR(255),
    position INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create RLS policies for contract_categories
ALTER TABLE contract_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own contract categories"
    ON contract_categories FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own contract categories"
    ON contract_categories FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own contract categories"
    ON contract_categories FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own contract categories"
    ON contract_categories FOR DELETE
    USING (auth.uid() = user_id);

-- Create RLS policies for companies
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view all companies"
    ON companies FOR SELECT
    USING (true);

CREATE POLICY "Users can insert companies"
    ON companies FOR INSERT
    WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can update companies"
    ON companies FOR UPDATE
    USING (auth.uid() = created_by)
    WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can delete companies"
    ON companies FOR DELETE
    USING (auth.uid() = created_by);

-- Create RLS policies for pipelines
ALTER TABLE pipelines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own pipelines"
    ON pipelines FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own pipelines"
    ON pipelines FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own pipelines"
    ON pipelines FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own pipelines"
    ON pipelines FOR DELETE
    USING (auth.uid() = user_id);

-- Create RLS policies for stages
ALTER TABLE stages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view stages of their pipelines"
    ON stages FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM pipelines
            WHERE pipelines.id = stages.pipeline_id
            AND pipelines.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can insert stages to their pipelines"
    ON stages FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM pipelines
            WHERE pipelines.id = stages.pipeline_id
            AND pipelines.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can update stages of their pipelines"
    ON stages FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM pipelines
            WHERE pipelines.id = stages.pipeline_id
            AND pipelines.user_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM pipelines
            WHERE pipelines.id = stages.pipeline_id
            AND pipelines.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can delete stages of their pipelines"
    ON stages FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM pipelines
            WHERE pipelines.id = stages.pipeline_id
            AND pipelines.user_id = auth.uid()
        )
    );

-- Create updated_at triggers
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_contract_categories_updated_at
    BEFORE UPDATE ON contract_categories
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_companies_updated_at
    BEFORE UPDATE ON companies
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_pipelines_updated_at
    BEFORE UPDATE ON pipelines
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_stages_updated_at
    BEFORE UPDATE ON stages
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column(); 