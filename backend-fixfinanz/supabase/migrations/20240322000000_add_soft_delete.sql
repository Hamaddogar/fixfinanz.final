-- Add is_deleted column to all tables
ALTER TABLE contract_categories ADD COLUMN is_deleted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE companies ADD COLUMN is_deleted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE pipelines ADD COLUMN is_deleted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE stages ADD COLUMN is_deleted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE meetings ADD COLUMN is_deleted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE calendar_settings ADD COLUMN is_deleted BOOLEAN NOT NULL DEFAULT FALSE;

-- Create indexes for is_deleted
CREATE INDEX idx_contract_categories_is_deleted ON contract_categories(is_deleted);
CREATE INDEX idx_companies_is_deleted ON companies(is_deleted);
CREATE INDEX idx_pipelines_is_deleted ON pipelines(is_deleted);
CREATE INDEX idx_stages_is_deleted ON stages(is_deleted);
CREATE INDEX idx_meetings_is_deleted ON meetings(is_deleted);
CREATE INDEX idx_calendar_settings_is_deleted ON calendar_settings(is_deleted);

-- Drop existing delete policies
DROP POLICY IF EXISTS "Users can delete their own contract categories" ON contract_categories;
DROP POLICY IF EXISTS "Users can delete companies" ON companies;
DROP POLICY IF EXISTS "Users can delete their own pipelines" ON pipelines;
DROP POLICY IF EXISTS "Users can delete stages of their pipelines" ON stages;
DROP POLICY IF EXISTS "Users can delete their own calendar settings" ON calendar_settings;

-- Update select policies to exclude deleted records
DROP POLICY IF EXISTS "Users can view their own contract categories" ON contract_categories;
DROP POLICY IF EXISTS "Users can view all companies" ON companies;
DROP POLICY IF EXISTS "Users can view their own pipelines" ON pipelines;
DROP POLICY IF EXISTS "Users can view stages of their pipelines" ON stages;
DROP POLICY IF EXISTS "Users can view their own calendar settings" ON calendar_settings;

-- Create new select policies with is_deleted check
CREATE POLICY "Users can view their own non-deleted contract categories"
    ON contract_categories FOR SELECT
    USING (auth.uid() = user_id AND is_deleted = FALSE);

CREATE POLICY "Users can view non-deleted companies"
    ON companies FOR SELECT
    USING (is_deleted = FALSE);

CREATE POLICY "Users can view their own non-deleted pipelines"
    ON pipelines FOR SELECT
    USING (auth.uid() = user_id AND is_deleted = FALSE);

CREATE POLICY "Users can view non-deleted stages of their pipelines"
    ON stages FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM pipelines
            WHERE pipelines.id = stages.pipeline_id
            AND pipelines.user_id = auth.uid()
            AND pipelines.is_deleted = FALSE
        )
        AND stages.is_deleted = FALSE
    );

CREATE POLICY "Users can view their own non-deleted calendar settings"
    ON calendar_settings FOR SELECT
    USING (auth.uid() = user_id AND is_deleted = FALSE);

-- Create soft delete policies
CREATE POLICY "Users can soft delete their own contract categories"
    ON contract_categories FOR UPDATE
    USING (auth.uid() = user_id AND is_deleted = FALSE)
    WITH CHECK (auth.uid() = user_id AND is_deleted = TRUE);

CREATE POLICY "Users can soft delete companies"
    ON companies FOR UPDATE
    USING (auth.uid() = created_by AND is_deleted = FALSE)
    WITH CHECK (auth.uid() = created_by AND is_deleted = TRUE);

CREATE POLICY "Users can soft delete their own pipelines"
    ON pipelines FOR UPDATE
    USING (auth.uid() = user_id AND is_deleted = FALSE)
    WITH CHECK (auth.uid() = user_id AND is_deleted = TRUE);

CREATE POLICY "Users can soft delete stages of their pipelines"
    ON stages FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM pipelines
            WHERE pipelines.id = stages.pipeline_id
            AND pipelines.user_id = auth.uid()
            AND pipelines.is_deleted = FALSE
        )
        AND stages.is_deleted = FALSE
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM pipelines
            WHERE pipelines.id = stages.pipeline_id
            AND pipelines.user_id = auth.uid()
            AND pipelines.is_deleted = FALSE
        )
        AND stages.is_deleted = TRUE
    );

CREATE POLICY "Users can soft delete their own calendar settings"
    ON calendar_settings FOR UPDATE
    USING (auth.uid() = user_id AND is_deleted = FALSE)
    WITH CHECK (auth.uid() = user_id AND is_deleted = TRUE);

-- Update update policies to exclude deleted records
DROP POLICY IF EXISTS "Users can update their own contract categories" ON contract_categories;
DROP POLICY IF EXISTS "Users can update companies" ON companies;
DROP POLICY IF EXISTS "Users can update their own pipelines" ON pipelines;
DROP POLICY IF EXISTS "Users can update stages of their pipelines" ON stages;
DROP POLICY IF EXISTS "Users can update their own calendar settings" ON calendar_settings;

-- Create new update policies with is_deleted check
CREATE POLICY "Users can update their own non-deleted contract categories"
    ON contract_categories FOR UPDATE
    USING (auth.uid() = user_id AND is_deleted = FALSE)
    WITH CHECK (auth.uid() = user_id AND is_deleted = FALSE);

CREATE POLICY "Users can update non-deleted companies"
    ON companies FOR UPDATE
    USING (auth.uid() = created_by AND is_deleted = FALSE)
    WITH CHECK (auth.uid() = created_by AND is_deleted = FALSE);

CREATE POLICY "Users can update their own non-deleted pipelines"
    ON pipelines FOR UPDATE
    USING (auth.uid() = user_id AND is_deleted = FALSE)
    WITH CHECK (auth.uid() = user_id AND is_deleted = FALSE);

CREATE POLICY "Users can update non-deleted stages of their pipelines"
    ON stages FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM pipelines
            WHERE pipelines.id = stages.pipeline_id
            AND pipelines.user_id = auth.uid()
            AND pipelines.is_deleted = FALSE
        )
        AND stages.is_deleted = FALSE
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM pipelines
            WHERE pipelines.id = stages.pipeline_id
            AND pipelines.user_id = auth.uid()
            AND pipelines.is_deleted = FALSE
        )
        AND stages.is_deleted = FALSE
    );

CREATE POLICY "Users can update their own non-deleted calendar settings"
    ON calendar_settings FOR UPDATE
    USING (auth.uid() = user_id AND is_deleted = FALSE)
    WITH CHECK (auth.uid() = user_id AND is_deleted = FALSE); 